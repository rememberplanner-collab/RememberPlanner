import { Component, ElementRef, HostListener, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { ChangeDetectorRef } from '@angular/core';
import { forkJoin, timeout } from 'rxjs';
import { ApiService, PlannerEvent } from '../../core/api.service';

interface CalendarDay {
  date: string;
  day: number;
  currentMonth: boolean;
  today: boolean;
}

interface MonthlyAnnotation {
  id: string;
  date: string;
  text: string;
}

interface EventForm {
  title: string;
  description: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  icon: string;
  urgency: 'good' | 'attention' | 'no-delay';
  repeat: 'none' | 'daily' | 'weekly' | 'monthly';
  repeatUntil: string;
}

@Component({
  selector: 'app-monthly-planner',
  standalone: true,
  imports: [FormsModule],
  templateUrl: './monthly-planner.html',
  styleUrl: './monthly-planner.scss'
})
export class MonthlyPlanner {
  api = inject(ApiService);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('calendarGrid') private calendarGrid?: ElementRef<HTMLElement>;

  items: PlannerEvent[] = [];
  calendarDays: CalendarDay[] = [];
  monthLabel = '';
  cursor = new Date();

  weekLabels = ['DOM', 'SEG', 'TER', 'QUA', 'QUI', 'SEX', 'SÁB'];
  loading = true;
  error = '';
  refreshError = '';
  private hasLoaded = false;
  draggedEventId: number | null = null;
  dragOverDate: string | null = null;
  monthlyAnnotations: MonthlyAnnotation[] = [];
  showMonthlyAnnotationModal = false;
  monthlyAnnotationDate = '';
  monthlyAnnotationText = '';
  monthlyAnnotationError = '';
  confirmDeleteMonthlyAnnotationId: string | null = null;
  annotationMonthStart = '';
  annotationMonthEnd = '';
  private editingMonthlyAnnotationId: string | null = null;
  private monthlyAnnotationSequence = 0;
  showEventForm = false;
  savingEvent = false;
  editingEvent: PlannerEvent | null = null;
  eventForm: EventForm = {
    title: '', description: '', eventDate: '', startTime: '', endTime: '',
    icon: '📌', urgency: 'good', repeat: 'none', repeatUntil: ''
  };
  private monthlyAnnotationsKey = '';
  private legacyMonthlyNotesKey = '';

  constructor() {
    this.cursor = new Date(this.cursor.getFullYear(), this.cursor.getMonth(), 1);
    this.buildCalendar();
    this.load();
  }

  @HostListener('window:planner-events-changed')
  onPlannerEventsChanged() {
    this.load();
  }

  /**
   * No mensal, mantém o dia de hoje visível quando a grade tiver rolagem
   * horizontal (principalmente em telas pequenas).
   */
  private scrollTodayIntoView() {
    if (typeof window === 'undefined') return;

    requestAnimationFrame(() => {
      const grid = this.calendarGrid?.nativeElement;
      if (!grid) return;

      const today = grid.querySelector<HTMLElement>('.calendar-day.today');
      if (!today) return;

      const maxScroll = Math.max(0, grid.scrollWidth - grid.clientWidth);
      if (maxScroll <= 0) return;

      const target = Math.min(
        maxScroll,
        Math.max(0, today.offsetLeft - (grid.clientWidth - today.offsetWidth) / 2)
      );

      grid.scrollTo({ left: target, behavior: 'auto' });
    });
  }

  @HostListener('window:resize')
  onWindowResize() {
    if (!this.loading) this.scrollTodayIntoView();
  }

  goBack() {
    if (typeof window !== 'undefined') {
      window.history.back();
    }
  }

  load(focusToday = false) {
    const initialLoad = !this.hasLoaded;
    const shouldFocusToday = focusToday || initialLoad;
    if (initialLoad) this.loading = true;
    this.error = '';
    this.refreshError = '';

    const start = this.api.localIsoDate(
      new Date(this.cursor.getFullYear(), this.cursor.getMonth(), 1)
    );
    const end = this.api.localIsoDate(
      new Date(this.cursor.getFullYear(), this.cursor.getMonth() + 1, 0)
    );

    this.api.eventRange(start, end).pipe(timeout(10000)).subscribe({
      next: events => {
        const rangeEvents = events ?? [];

        // A agenda diária e o planner semanal usam a mesma API.
        // Se o endpoint de intervalo retornar vazio, fazemos uma segunda
        // leitura por dia para garantir que o mensal nunca fique dessincronizado.
        if (rangeEvents.length > 0) {
          this.items = rangeEvents;
          this.hasLoaded = true;
          this.loading = false;
          this.cdr.detectChanges();
          if (shouldFocusToday) this.scrollTodayIntoView();
          return;
        }

        const year = this.cursor.getFullYear();
        const month = this.cursor.getMonth();
        const daysInMonth = new Date(year, month + 1, 0).getDate();
        const requests = Array.from({ length: daysInMonth }, (_, index) => {
          const date = this.api.localIsoDate(new Date(year, month, index + 1));
          return this.api.events(date).pipe(timeout(10000));
        });

        forkJoin(requests).subscribe({
          next: dailyResults => {
            this.items = dailyResults
              .flat()
              .sort((a, b) =>
                a.eventDate.localeCompare(b.eventDate) ||
                (a.startTime ?? '99:99').localeCompare(b.startTime ?? '99:99')
              );
            this.hasLoaded = true;
            this.loading = false;
            this.cdr.detectChanges();
            if (shouldFocusToday) this.scrollTodayIntoView();
          },
          error: err => {
            console.error('Erro ao sincronizar dias do calendário mensal:', err);
            if (!this.hasLoaded) this.items = [];
            this.loading = false;
            const message = 'Não foi possível sincronizar os compromissos deste mês.';
            if (this.hasLoaded) this.refreshError = message;
            else this.error = message;
            this.cdr.detectChanges();
          }
        });
      },
      error: err => {
        console.error('Erro ao carregar calendário mensal:', err);
        if (!this.hasLoaded) this.items = [];
        this.loading = false;
        const message = 'Não foi possível carregar os compromissos deste mês.';
        if (this.hasLoaded) this.refreshError = message;
        else this.error = message;
        this.cdr.detectChanges();
      }
    });
  }

  buildCalendar() {
    const year = this.cursor.getFullYear();
    const month = this.cursor.getMonth();

    this.confirmDeleteMonthlyAnnotationId = null;
    const monthKey = `${year}-${String(month + 1).padStart(2, '0')}`;
    this.monthlyAnnotationsKey = `planner-monthly-annotations-${monthKey}`;
    this.legacyMonthlyNotesKey = `planner-monthly-notes-${monthKey}`;
    this.annotationMonthStart = `${monthKey}-01`;
    this.annotationMonthEnd = this.api.localIsoDate(new Date(year, month + 1, 0));
    this.loadMonthlyAnnotations();

    this.monthLabel = new Intl.DateTimeFormat('pt-BR', {
      month: 'long',
      year: 'numeric'
    }).format(this.cursor);

    const firstWeekday = new Date(year, month, 1).getDay();
    const daysInMonth = new Date(year, month + 1, 0).getDate();
    const previousMonthDays = new Date(year, month, 0).getDate();
    const today = this.api.isoToday();

    this.calendarDays = [];

    const totalCells = Math.ceil((firstWeekday + daysInMonth) / 7) * 7;

    for (let i = 0; i < totalCells; i++) {
      const dayIndex = i - firstWeekday + 1;
      let date: Date;
      let currentMonth = true;

      if (dayIndex < 1) {
        date = new Date(year, month - 1, previousMonthDays + dayIndex);
        currentMonth = false;
      } else if (dayIndex > daysInMonth) {
        date = new Date(year, month + 1, dayIndex - daysInMonth);
        currentMonth = false;
      } else {
        date = new Date(year, month, dayIndex);
      }

      const iso = this.api.localIsoDate(date);

      this.calendarDays.push({
        date: iso,
        day: date.getDate(),
        currentMonth,
        today: iso === today
      });
    }
  }

  dragEvent(event: PlannerEvent, drag: DragEvent) {
    this.draggedEventId = event.id;
    this.dragOverDate = null;
    drag.dataTransfer?.setData('text/plain', 'event:' + event.id);
    if (drag.dataTransfer) drag.dataTransfer.effectAllowed = 'move';
  }

  allowDayDrop(date: string, drag: DragEvent) {
    drag.preventDefault();
    drag.stopPropagation();
    this.dragOverDate = date;
    if (drag.dataTransfer) drag.dataTransfer.dropEffect = 'move';
  }

  leaveDayDrop(date: string) {
    if (this.dragOverDate === date) this.dragOverDate = null;
  }

  dropEvent(date: string, drag: DragEvent) {
    drag.preventDefault();
    drag.stopPropagation();

    const raw = drag.dataTransfer?.getData('text/plain') || '';
    const idText = raw.startsWith('event:') ? raw.slice(6) : String(this.draggedEventId ?? '');
    const id = Number(idText);
    const original = this.items.find(event => event.id === id);

    if (!original) {
      this.endDrag();
      return;
    }

    if (original.eventDate === date) {
      this.endDrag();
      return;
    }

    this.api.updateEvent(original.id, {
      title: original.title,
      description: original.description ?? '',
      eventDate: date,
      startTime: original.startTime,
      endTime: original.endTime,
      icon: original.icon ?? '📌',
      urgency: original.urgency ?? 'good',
      completed: original.completed
    }).subscribe({
      next: () => {
        this.endDrag();
        this.load();
      },
      error: err => {
        console.error('Erro ao mover compromisso no mensal:', err);
        this.error = 'Não foi possível mover o compromisso para este dia.';
        this.endDrag();
        this.cdr.detectChanges();
      }
    });
  }

  endDrag() {
    this.draggedEventId = null;
    this.dragOverDate = null;
  }

  eventsFor(date: string): PlannerEvent[] {
    return this.items
      .filter(event => event.eventDate === date)
      .sort((a, b) => (a.startTime ?? '99:99').localeCompare(b.startTime ?? '99:99'));
  }

  openAddEvent(date?: string) {
    this.editingEvent = null;
    this.eventForm = {
      title: '', description: '', eventDate: date ?? this.api.isoToday(),
      startTime: '', endTime: '', icon: '📌', urgency: 'good', repeat: 'none', repeatUntil: ''
    };
    this.showEventForm = true;
  }

  openEditEvent(event: PlannerEvent, click?: MouseEvent) {
    click?.stopPropagation();
    this.editingEvent = event;
    this.eventForm = {
      title: event.title ?? '',
      description: event.description ?? '',
      eventDate: event.eventDate,
      startTime: event.startTime?.slice(0, 5) ?? '',
      endTime: event.endTime?.slice(0, 5) ?? '',
      icon: event.icon ?? '📌',
      urgency: event.urgency ?? 'good', repeat: 'none', repeatUntil: ''
    };
    this.showEventForm = true;
  }

  closeAddEvent() {
    if (!this.savingEvent) {
      this.showEventForm = false;
      this.editingEvent = null;
    }
  }

  saveNewEvent() {
    if (!this.eventForm.title.trim() || !this.eventForm.eventDate || this.savingEvent) return;

    this.savingEvent = true;
    const payload: Partial<PlannerEvent> = {
      title: this.eventForm.title.trim(),
      description: this.eventForm.description.trim(),
      eventDate: this.eventForm.eventDate,
      startTime: this.eventForm.startTime || '00:00',
      endTime: this.eventForm.endTime || '00:00',
      icon: this.eventForm.icon || '📌',
      urgency: this.eventForm.urgency,
      completed: this.editingEvent?.completed ?? false
    };

    const request = this.editingEvent
      ? this.api.updateEvent(this.editingEvent.id, payload)
      : this.api.createEvent(payload);

    request.pipe(timeout(10000)).subscribe({
      next: saved => {
        if (!this.editingEvent && this.eventForm.repeat !== 'none' && this.eventForm.repeatUntil) {
          this.createRepeatSeries(saved, this.eventForm.repeat, this.eventForm.repeatUntil);
          return;
        }
        this.savingEvent = false;
        this.showEventForm = false;
        this.editingEvent = null;
        this.load();
      },
      error: err => {
        console.error('Erro ao salvar compromisso mensal:', err);
        this.savingEvent = false;
        this.error = 'Não foi possível salvar o compromisso.';
        this.cdr.detectChanges();
      }
    });
  }

  private createRepeatSeries(base: PlannerEvent, repeat: 'daily' | 'weekly' | 'monthly', until: string) {
    const dates: string[] = [];
    let cursor = new Date(base.eventDate + 'T12:00:00');
    const limit = new Date(until + 'T12:00:00');
    for (let guard = 0; guard < 366 && cursor < limit; guard++) {
      if (repeat === 'daily') cursor.setDate(cursor.getDate() + 1);
      else if (repeat === 'weekly') cursor.setDate(cursor.getDate() + 7);
      else cursor.setMonth(cursor.getMonth() + 1);
      if (cursor > limit) break;
      dates.push(this.api.localIsoDate(cursor));
    }
    const next = (index: number) => {
      if (index >= dates.length) { this.savingEvent = false; this.showEventForm = false; this.editingEvent = null; this.load(); return; }
      this.api.createEvent({
        title: base.title, description: base.description ?? '', eventDate: dates[index],
        startTime: base.startTime, endTime: base.endTime, icon: base.icon ?? '📌',
        urgency: base.urgency ?? this.eventForm.urgency, completed: false
      }).subscribe({
        next: () => next(index + 1),
        error: err => { console.error(err); this.savingEvent = false; this.error = 'O primeiro compromisso foi salvo, mas não foi possível concluir todas as repetições.'; this.cdr.detectChanges(); }
      });
    };
    next(0);
  }

  deleteEvent() {
    if (!this.editingEvent || this.savingEvent) return;

    this.savingEvent = true;
    this.api.deleteEvent(this.editingEvent.id).subscribe({
      next: () => {
        this.savingEvent = false;
        this.showEventForm = false;
        this.editingEvent = null;
        this.load();
      },
      error: err => {
        console.error('Erro ao excluir compromisso mensal:', err);
        this.savingEvent = false;
        this.error = 'Não foi possível excluir o compromisso.';
        this.cdr.detectChanges();
      }
    });
  }



  previousMonth() {
    this.cursor = new Date(this.cursor.getFullYear(), this.cursor.getMonth() - 1, 1);
    this.buildCalendar();
    this.load();
  }

  nextMonth() {
    this.cursor = new Date(this.cursor.getFullYear(), this.cursor.getMonth() + 1, 1);
    this.buildCalendar();
    this.load();
  }

  goToToday() {
    const today = new Date();
    this.cursor = new Date(today.getFullYear(), today.getMonth(), 1);
    this.buildCalendar();
    this.load(true);
  }

  eventTime(event: PlannerEvent): string {
    if (!event.startTime) return '';
    return event.startTime.slice(0, 5);
  }

  get sortedMonthlyAnnotations(): MonthlyAnnotation[] {
    return [...this.monthlyAnnotations].sort((a, b) =>
      b.date.localeCompare(a.date) || b.id.localeCompare(a.id)
    );
  }

  formatAnnotationDate(date: string): string {
    if (!date) return 'Anotação antiga sem data';
    const parsedDate = new Date(`${date}T12:00:00`);
    if (Number.isNaN(parsedDate.getTime())) return 'Data inválida';
    return new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'long' })
      .format(parsedDate);
  }

  private loadMonthlyAnnotations() {
    if (typeof window === 'undefined') return;

    this.monthlyAnnotationError = '';
    const saved = window.localStorage.getItem(this.monthlyAnnotationsKey);
    if (saved !== null) {
      try {
        const parsed: unknown = JSON.parse(saved);
        this.monthlyAnnotations = Array.isArray(parsed)
          ? parsed.filter((item): item is MonthlyAnnotation =>
              !!item &&
              typeof item.id === 'string' &&
              typeof item.date === 'string' &&
              typeof item.text === 'string'
            )
          : [];
      } catch (error) {
        console.error('Erro ao carregar anotações mensais:', error);
        this.monthlyAnnotations = [];
        this.monthlyAnnotationError = 'Não foi possível carregar as anotações deste mês.';
      }
      return;
    }

    const legacyText = window.localStorage.getItem(this.legacyMonthlyNotesKey)?.trim() ?? '';
    this.monthlyAnnotations = legacyText
      ? [{ id: 'legacy-monthly-note', date: '', text: legacyText }]
      : [];
  }

  private saveMonthlyAnnotations(): boolean {
    if (typeof window === 'undefined' || !this.monthlyAnnotationsKey) return false;
    try {
      window.localStorage.setItem(this.monthlyAnnotationsKey, JSON.stringify(this.monthlyAnnotations));
      this.monthlyAnnotationError = '';
      return true;
    } catch (error) {
      console.error('Erro ao salvar anotações mensais:', error);
      this.monthlyAnnotationError = 'Não foi possível salvar as anotações neste dispositivo.';
      return false;
    }
  }

  private defaultAnnotationDate(): string {
    const today = this.api.isoToday();
    return today >= this.annotationMonthStart && today <= this.annotationMonthEnd
      ? today
      : this.annotationMonthStart;
  }

  openNewMonthlyAnnotation() {
    this.editingMonthlyAnnotationId = null;
    this.monthlyAnnotationDate = this.defaultAnnotationDate();
    this.monthlyAnnotationText = '';
    this.monthlyAnnotationError = '';
    this.showMonthlyAnnotationModal = true;
  }

  editMonthlyAnnotation(annotation: MonthlyAnnotation) {
    this.editingMonthlyAnnotationId = annotation.id;
    this.monthlyAnnotationDate = annotation.date || this.defaultAnnotationDate();
    this.monthlyAnnotationText = annotation.text;
    this.monthlyAnnotationError = '';
    this.showMonthlyAnnotationModal = true;
  }

  closeMonthlyAnnotationModal() {
    this.showMonthlyAnnotationModal = false;
    this.editingMonthlyAnnotationId = null;
    this.monthlyAnnotationText = '';
    this.monthlyAnnotationError = '';
  }

  saveMonthlyAnnotation() {
    const text = this.monthlyAnnotationText.trim();
    if (!text || !this.monthlyAnnotationDate) {
      this.monthlyAnnotationError = 'Informe o dia e a anotação.';
      return;
    }
    if (
      this.monthlyAnnotationDate < this.annotationMonthStart ||
      this.monthlyAnnotationDate > this.annotationMonthEnd
    ) {
      this.monthlyAnnotationError = 'Escolha um dia deste mês.';
      return;
    }

    const id = this.editingMonthlyAnnotationId
      ?? `monthly-${Date.now()}-${++this.monthlyAnnotationSequence}`;
    const annotation = { id, date: this.monthlyAnnotationDate, text };
    this.monthlyAnnotations = this.editingMonthlyAnnotationId
      ? this.monthlyAnnotations.map(item => item.id === id ? annotation : item)
      : [...this.monthlyAnnotations, annotation];

    if (this.saveMonthlyAnnotations()) this.closeMonthlyAnnotationModal();
  }

  requestDeleteMonthlyAnnotation(id: string) {
    this.confirmDeleteMonthlyAnnotationId = id;
  }

  cancelDeleteMonthlyAnnotation() {
    this.confirmDeleteMonthlyAnnotationId = null;
  }

  confirmDeleteMonthlyAnnotation() {
    const id = this.confirmDeleteMonthlyAnnotationId;
    if (!id) return;
    this.monthlyAnnotations = this.monthlyAnnotations.filter(item => item.id !== id);
    this.confirmDeleteMonthlyAnnotationId = null;
    this.saveMonthlyAnnotations();
  }

  trackEvent(event: PlannerEvent) {
    return event.id;
  }
}
