import { ChangeDetectorRef, Component, ElementRef, HostListener, ViewChild, inject } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ApiService, PlannerEvent, RecurringMagnetTemplate } from '../../core/api.service';

type Urgency = 'good' | 'attention' | 'no-delay';

interface BoardItem {
  id: string;
  urgency: Urgency;
  title: string;
  kind: 'Atividade' | 'Compromisso';
  icon: string;
  date: string;
  time?: string;
  eventId?: number;
  description?: string;
  startTime?: string;
  endTime?: string;
  unscheduled?: boolean;
}

interface WeekDay {
  date: string;
  shortName: string;
  number: string;
  isToday: boolean;
}

interface RecurringMagnet {
  id: string;
  urgency: Urgency;
  title: string;
  icon: string;
  description: string;
  startTime?: string;
  endTime?: string;
}

interface EventForm {
  title: string;
  description: string;
  eventDate: string;
  startTime: string;
  endTime: string;
  icon: string;
  urgency: Urgency;
  repeat: 'none' | 'daily' | 'weekly' | 'monthly';
  repeatUntil: string;
}

@Component({
  selector: 'app-weekly-planner',
  standalone: true,
  imports: [FormsModule, MatIconModule],
  templateUrl: './weekly-planner.html',
  styleUrl: './weekly-planner.scss'
})
export class WeeklyPlanner {
  @HostListener('window:planner-events-changed')
  refreshAfterEventChange() {
    this.load();
  }

  @HostListener('window:planner-recurring-magnets-changed')
  refreshRecurringMagnets() {
    this.loadRecurringMagnets();
  }

  private api = inject(ApiService);
  private cdr = inject(ChangeDetectorRef);

  @ViewChild('weekBoard') private weekBoard?: ElementRef<HTMLElement>;
  @ViewChild('weekScrollRange') private weekScrollRange?: ElementRef<HTMLInputElement>;

  loading = true;
  error = '';
  refreshError = '';
  private hasLoaded = false;
  recurringMagnetsError = '';
  weekStart = this.startOfWeek(this.api.isoToday());
  weekDays: WeekDay[] = [];
  boardItems: BoardItem[] = [];
  events: PlannerEvent[] = [];
  draggedBoardId: string | null = null;
  draggedRecurringId: string | null = null;
  selectedBoardId: string | null = null;
  selectedRecurringId: string | null = null;
  trashActive = false;
  undoDeleteEventId: number | null = null;
  undoDeleteItem: BoardItem | null = null;
  undoDeleteTimer: ReturnType<typeof setTimeout> | null = null;
  showRecurringMagnets = false;
  showEventModal = false;
  savingEvent = false;
  editingEvent: PlannerEvent | null = null;
  creatingRecurringMagnet = false;
  showUrgencyField = false;
  eventForm: EventForm = this.emptyEventForm();
  private userChangedWeek = false;

  recurringMagnets: RecurringMagnet[] = [
    { id: 'limpar-sala', title: 'Limpar sala', icon: '🧹', description: 'Tarefa recorrente', urgency: 'good' },
    { id: 'consulta', title: 'Consulta', icon: '🩺', description: 'Compromisso recorrente', urgency: 'attention' },
    { id: 'exame', title: 'Exame', icon: '🧪', description: 'Compromisso recorrente', urgency: 'no-delay' },
    { id: 'mercado', title: 'Mercado', icon: '🛒', description: 'Tarefa recorrente', urgency: 'good' },
    { id: 'academia', title: 'Academia', icon: '🏃', description: 'Atividade recorrente', urgency: 'good' }
  ];

  constructor() {
    this.buildWeekDays();
    this.load();
    this.loadRecurringMagnets();
  }

  private loadRecurringMagnets() {
    this.api.recurringMagnets().subscribe({
      next: templates => {
        const builtIns = this.recurringMagnets.filter(magnet => !magnet.id.startsWith('custom-'));
        const custom = templates.map(template => ({
          id: `custom-${template.id}`,
          title: template.title,
          description: template.description || 'Ímã recorrente',
          icon: template.icon || '📌',
          startTime: template.startTime?.slice(0, 5) ?? '',
          endTime: template.endTime?.slice(0, 5) ?? '',
          urgency: template.urgency
        }));
        this.recurringMagnets = [...builtIns, ...custom];
        this.recurringMagnetsError = '';
        this.cdr.detectChanges();
      },
      error: error => {
        console.error('Erro ao carregar ímãs recorrentes:', error);
        this.recurringMagnetsError = 'Não foi possível carregar seus ímãs recorrentes.';
        this.cdr.detectChanges();
      }
    });
  }

  private emptyEventForm(): EventForm {
    return { title: '', description: '', eventDate: this.api.isoToday(), startTime: '', endTime: '', icon: '📌', urgency: 'good', repeat: 'none', repeatUntil: '' };
  }

  private startOfWeek(date: string) {
    const d = new Date(`${date}T12:00:00`);
    d.setDate(d.getDate() - d.getDay());
    return this.api.localIsoDate(d);
  }

  private buildWeekDays() {
    this.weekDays = Array.from({ length: 7 }, (_, index) => {
      const d = new Date(`${this.weekStart}T12:00:00`);
      d.setDate(d.getDate() + index);
      const date = this.api.localIsoDate(d);
      return {
        date,
        shortName: new Intl.DateTimeFormat('pt-BR', { weekday: 'short' }).format(d).replace('.', '').toUpperCase(),
        number: String(d.getDate()).padStart(2, '0'),
        isToday: date === this.api.isoToday()
      };
    });
  }

  weekLabel() {
    const start = new Date(`${this.weekDays[0].date}T12:00:00`);
    const end = new Date(`${this.weekDays[6].date}T12:00:00`);
    const s = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(start).replace('.', '');
    const e = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(end).replace('.', '');
    return `${s} — ${e}`;
  }

  syncWeekScroll(event: Event) {
    const board = event.target as HTMLElement;
    if (this.weekScrollRange) this.weekScrollRange.nativeElement.value = String(board.scrollLeft);
  }

  seekWeekScroll(event: Event) {
    const range = event.target as HTMLInputElement;
    this.weekScrollPosition(Number(range.value));
  }

  private weekScrollPosition(position: number) {
    const board = this.weekBoard?.nativeElement;
    if (!board) return;
    board.scrollLeft = position;
    if (this.weekScrollRange) this.weekScrollRange.nativeElement.value = String(position);
  }

  /**
   * Sempre deixa o dia de hoje visível quando o planner abre ou a janela muda
   * de tamanho. Em telas estreitas a semana continua rolável, mas nunca abre
   * "perdida" em outro dia.
   */
  private scrollTodayIntoView() {
    if (typeof window === 'undefined') return;

    requestAnimationFrame(() => {
      const board = this.weekBoard?.nativeElement;
      if (!board) return;

      const today = board.querySelector<HTMLElement>('.today-column');
      if (!today) return;

      const maxScroll = Math.max(0, board.scrollWidth - board.clientWidth);
      const target = Math.min(
        maxScroll,
        Math.max(0, today.offsetLeft - (board.clientWidth - today.offsetWidth) / 2)
      );

      if (this.weekScrollRange) {
        this.weekScrollRange.nativeElement.max = String(maxScroll);
        this.weekScrollRange.nativeElement.disabled = maxScroll === 0;
      }
      board.scrollTo({ left: target, behavior: 'auto' });
      this.weekScrollPosition(target);
    });
  }

  @HostListener('window:resize')
  onWindowResize() {
    if (!this.loading) this.scrollTodayIntoView();
  }

  changeWeek(days: number) {
    this.userChangedWeek = true;
    const d = new Date(`${this.weekStart}T12:00:00`);
    d.setDate(d.getDate() + days);
    this.weekStart = this.api.localIsoDate(d);
    this.buildWeekDays();
    this.load();
  }

  private buildBoardItems(events: PlannerEvent[]) {
    this.events = events;
    this.boardItems = events.map(event => ({
      id: `event-${event.id}`,
      title: event.title,
      kind: 'Compromisso' as const,
      icon: event.icon || '📌',
      urgency: this.getUrgency(`event-${event.id}`),
      date: event.eventDate,
      time: event.startTime ? this.formatTime(event.startTime) : undefined,
      eventId: event.id,
      description: event.description ?? '',
      startTime: event.startTime ?? undefined,
      endTime: event.endTime ?? undefined,
      unscheduled: this.isUnscheduledEvent(event.id)
    }));
  }

  boardItemsFor(date: string) {
    return this.boardItems.filter(item => item.date === date).sort((a,b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
  }

  load() {
    const initialLoad = !this.hasLoaded;
    const currentWeekStart = this.startOfWeek(this.api.isoToday());
    if (!this.userChangedWeek && this.weekStart !== currentWeekStart) {
      this.weekStart = currentWeekStart;
      this.buildWeekDays();
    }

    if (initialLoad) this.loading = true;
    this.error = '';
    this.refreshError = '';
    const start = this.weekDays[0]?.date ?? this.weekStart;
    const end = this.weekDays[6]?.date ?? this.weekStart;
    this.api.eventRange(start, end).subscribe({
      next: events => {
        this.buildBoardItems(events);
        this.hasLoaded = true;
        this.loading = false;
        this.cdr.detectChanges();
        if (initialLoad) this.scrollTodayIntoView();
      },
      error: e => {
        console.error(e);
        const message = 'Não foi possível carregar o planejamento da semana. Verifique se o Spring Boot está rodando.';
        if (this.hasLoaded) this.refreshError = message;
        else this.error = message;
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  dragBoard(item: BoardItem, event: DragEvent) {
    this.draggedBoardId = item.id; this.draggedRecurringId = null;
    event.dataTransfer?.setData('text/plain', `board:${item.id}`);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  }

  dragRecurring(item: RecurringMagnet, event: DragEvent) {
    this.draggedRecurringId = item.id; this.draggedBoardId = null;
    event.dataTransfer?.setData('text/plain', `recurring:${item.id}`);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
  }

  allowBoardDrop(event: DragEvent) {
    event.preventDefault();
    if (event.dataTransfer) event.dataTransfer.dropEffect = this.draggedRecurringId ? 'copy' : 'move';
  }

  dropBoard(date: string, event: DragEvent) {
    event.preventDefault();
    const raw = event.dataTransfer?.getData('text/plain') || '';
    const recurringId = raw.startsWith('recurring:') ? raw.replace('recurring:', '') : this.draggedRecurringId;

    if (recurringId) {
      const preset = this.recurringMagnets.find(x => x.id === recurringId);
      if (!preset) return;

      if (preset.urgency === 'no-delay') {
        this.openUrgentRecurringMagnet(preset, date);
        this.endBoardDrag();
        return;
      }

      this.api.createEvent({
        title: preset.title, description: preset.description, eventDate: date,
        startTime: preset.startTime || null, endTime: preset.endTime || null,
        icon: preset.icon, urgency: preset.urgency, completed: false
      }).subscribe({
        next: created => { this.setUrgency(`event-${created.id}`, preset.urgency); this.setUnscheduled(created.id, true); this.endBoardDrag(); this.load(); },
        error: e => { console.error(e); this.error = 'Não foi possível adicionar esse ímã.'; this.cdr.detectChanges(); }
      });
      return;
    }

    const id = raw.startsWith('board:') ? raw.replace('board:', '') : this.draggedBoardId;
    const item = this.boardItems.find(x => x.id === id);
    if (!item?.eventId) return;
    const original = this.events.find(x => x.id === item.eventId);
    if (!original) return;
    const previousDate = item.date;
    item.date = date;
    this.cdr.detectChanges();

    this.api.updateEvent(item.eventId, {
      title: original.title,
      description: original.description ?? '',
      eventDate: date,
      startTime: original.startTime,
      endTime: original.endTime,
      icon: original.icon ?? '📌',
      urgency: original.urgency ?? item.urgency,
      completed: original.completed
    }).subscribe({
      next: updated => {
        // Atualiza somente o ímã que foi movido. Não recarrega a semana inteira.
        // Assim o arraste fica contínuo e a página não pisca nem volta para "Carregando".
        const index = this.events.findIndex(x => x.id === updated.id);
        if (index >= 0) {
          this.events[index] = updated;
        }
        this.buildBoardItems(this.events);
        this.endBoardDrag();
        this.cdr.detectChanges();
      },
      error: e => {
        console.error(e);
        item.date = previousDate;
        this.buildBoardItems(this.events);
        this.error = 'Não foi possível mover o ímã.';
        this.endBoardDrag();
        this.cdr.detectChanges();
      }
    });
  }

  private openUrgentRecurringMagnet(preset: RecurringMagnet, date: string) {
    this.creatingRecurringMagnet = false;
    this.showUrgencyField = true;
    this.editingEvent = null;
    this.eventForm = {
      ...this.emptyEventForm(),
      title: preset.title,
      description: preset.description,
      eventDate: date,
      startTime: '',
      endTime: '',
      icon: preset.icon,
      urgency: 'no-delay', repeat: 'none', repeatUntil: ''
    };
    this.showEventModal = true;
  }

  selectMagnetForPlacement(item: BoardItem, event?: MouseEvent) {
    event?.stopPropagation();
    this.selectedBoardId = item.id; this.selectedRecurringId = null;
  }

  selectRecurringForPlacement(item: RecurringMagnet, event?: MouseEvent) {
    event?.stopPropagation();
    this.selectedRecurringId = item.id; this.selectedBoardId = null;
  }

  cancelMagnetPlacement() {
    this.selectedBoardId = null; this.selectedRecurringId = null;
  }

  placeSelectedMagnet(date: string, event?: MouseEvent) {
    event?.stopPropagation();
    if (this.selectedRecurringId) {
      const preset = this.recurringMagnets.find(x => x.id === this.selectedRecurringId);
      if (!preset) return;

      if (preset.urgency === 'no-delay') {
        this.openUrgentRecurringMagnet(preset, date);
        this.cancelMagnetPlacement();
        return;
      }

      this.api.createEvent({
        title: preset.title, description: preset.description, eventDate: date,
        startTime: preset.startTime || '00:00', endTime: preset.endTime || '00:00',
        icon: preset.icon, urgency: preset.urgency, completed: false
      }).subscribe({
        next: created => { this.setUrgency(`event-${created.id}`, preset.urgency); this.setUnscheduled(created.id, true); this.cancelMagnetPlacement(); this.load(); },
        error: e => { console.error(e); this.error = 'Não foi possível colocar esse ímã nesse dia.'; this.cdr.detectChanges(); }
      });
      return;
    }
    const item = this.boardItems.find(x => x.id === this.selectedBoardId);
    if (!item?.eventId) return;
    const original = this.events.find(x => x.id === item.eventId);
    if (!original) return;
    const previousDate = item.date;
    item.date = date;
    this.buildBoardItems(this.events);
    this.cdr.detectChanges();

    this.api.updateEvent(item.eventId, {
      title: original.title,
      description: original.description ?? '',
      eventDate: date,
      startTime: original.startTime,
      endTime: original.endTime,
      icon: original.icon ?? '📌',
      urgency: original.urgency ?? item.urgency,
      completed: original.completed
    }).subscribe({
      next: updated => {
        const index = this.events.findIndex(x => x.id === updated.id);
        if (index >= 0) this.events[index] = updated;
        this.buildBoardItems(this.events);
        this.cancelMagnetPlacement();
        this.cdr.detectChanges();
      },
      error: e => {
        console.error(e);
        item.date = previousDate;
        this.buildBoardItems(this.events);
        this.error = 'Não foi possível mover o ímã.';
        this.cancelMagnetPlacement();
        this.cdr.detectChanges();
      }
    });
  }

  allowTrashDrop(event: DragEvent) { event.preventDefault(); this.trashActive = true; }
  leaveTrashDrop() { this.trashActive = false; }
  dropInTrash(event: DragEvent) {
    event.preventDefault(); this.trashActive = false;
    const raw = event.dataTransfer?.getData('text/plain') || '';
    const id = raw.startsWith('board:') ? raw.replace('board:', '') : this.draggedBoardId;
    const item = this.boardItems.find(x => x.id === id);
    if (!item?.eventId) return;
    this.api.deleteEvent(item.eventId).subscribe({
      next: () => {
        this.endBoardDrag();
        this.undoDeleteEventId = item.eventId!;
        this.undoDeleteItem = item;
        this.load();
        if (this.undoDeleteTimer) clearTimeout(this.undoDeleteTimer);
        this.undoDeleteTimer = setTimeout(() => {
          this.undoDeleteEventId = null;
          this.undoDeleteItem = null;
          this.cdr.detectChanges();
        }, 10000);
      },
      error: e => { console.error(e); this.error = 'Não foi possível excluir o ímã.'; this.cdr.detectChanges(); }
    });
  }

  undoDelete() {
    const item = this.undoDeleteItem;
    if (!item || !this.undoDeleteEventId) return;

    const eventId = this.undoDeleteEventId;
    const payload: Partial<PlannerEvent> = {
      title: item.title,
      description: item.description,
      eventDate: item.date,
      startTime: item.startTime || null,
      endTime: item.endTime || null,
      icon: item.icon || '📌',
      urgency: item.urgency || 'good',
      completed: false
    };

    this.api.createEvent(payload).subscribe({
      next: created => {
        this.setUrgency(`event-${created.id}`, item.urgency || 'good');
        this.setUnscheduled(created.id, item.unscheduled ?? false);
        this.undoDeleteEventId = null;
        this.undoDeleteItem = null;
        if (this.undoDeleteTimer) clearTimeout(this.undoDeleteTimer);
        this.load();
      },
      error: e => {
        console.error(e);
        this.error = 'Não foi possível recuperar o compromisso.';
        this.cdr.detectChanges();
      }
    });
  }

  endBoardDrag() { this.draggedBoardId = null; this.draggedRecurringId = null; this.trashActive = false; }

  openNewMagnet(date?: string) {
    this.creatingRecurringMagnet = false; this.showUrgencyField = false; this.editingEvent = null;
    this.eventForm = { ...this.emptyEventForm(), eventDate: date ?? this.api.isoToday() };
    this.showEventModal = true;
  }

  openBoardItem(item: BoardItem) {
    if (!item.eventId) return;
    this.api.eventRange(item.date, item.date).subscribe(events => {
      const event = events.find(x => x.id === item.eventId);
      if (!event) return;
      this.editingEvent = event; this.creatingRecurringMagnet = false; this.showUrgencyField = true;
      this.eventForm = {
        title: event.title ?? '', description: event.description ?? '', eventDate: event.eventDate,
        startTime: this.isUnscheduledEvent(event.id) ? '' : this.formatTime(event.startTime),
        endTime: this.isUnscheduledEvent(event.id) ? '' : this.formatTime(event.endTime),
        icon: event.icon ?? '📌', urgency: this.getUrgency(`event-${event.id}`), repeat: 'none', repeatUntil: ''
      };
      this.showEventModal = true;
    });
  }

  openNewRecurringMagnet() {
    this.creatingRecurringMagnet = true; this.showUrgencyField = true; this.editingEvent = null;
    this.recurringMagnetsError = '';
    this.eventForm = { ...this.emptyEventForm(), description: 'Ímã recorrente' };
    this.showEventModal = true;
  }

  closeEventModal() {
    if (this.savingEvent) return;
    this.showEventModal = false; this.editingEvent = null; this.creatingRecurringMagnet = false;
  }

  saveEvent() {
    const title = this.eventForm.title.trim();
    if (!title || (!this.creatingRecurringMagnet && !this.eventForm.eventDate)) return;

    if (this.creatingRecurringMagnet && !this.editingEvent) {
      if (this.recurringMagnets.some(magnet => magnet.title.trim().toLocaleLowerCase() === title.toLocaleLowerCase())) {
        this.recurringMagnetsError = 'Já existe um ímã recorrente com esse título.';
        return;
      }

      const icon = this.eventForm.icon === '📌' && /(limpeza|limpar|faxina)/i.test(title)
        ? '🧹'
        : this.eventForm.icon || '📌';
      this.savingEvent = true;
      this.recurringMagnetsError = '';
      this.api.createRecurringMagnet({
        title,
        description: this.eventForm.description.trim(),
        icon,
        urgency: this.eventForm.urgency,
        startTime: this.eventForm.startTime || null,
        endTime: this.eventForm.endTime || null
      }).subscribe({
        next: () => {
          this.savingEvent = false;
          this.closeEventModal();
        },
        error: error => {
          console.error('Erro ao salvar ímã recorrente:', error);
          this.savingEvent = false;
          this.recurringMagnetsError = 'Não foi possível salvar o ímã recorrente na sua conta.';
          this.cdr.detectChanges();
        }
      });
      return;
    }

    if (this.eventForm.urgency === 'no-delay' && !this.eventForm.startTime) {
      this.error = 'Para um compromisso essencial, informe obrigatoriamente o horário de início.';
      this.cdr.detectChanges();
      return;
    }
    this.savingEvent = true;
    const payload: Partial<PlannerEvent> = {
      title, description: this.eventForm.description.trim(),
      eventDate: this.eventForm.eventDate, startTime: this.eventForm.startTime || null,
      endTime: this.eventForm.endTime || null, icon: this.eventForm.icon || '📌',
      urgency: this.eventForm.urgency,
      completed: this.editingEvent?.completed ?? false
    };
    const request = this.editingEvent ? this.api.updateEvent(this.editingEvent.id, payload) : this.api.createEvent(payload);
    request.subscribe({
      next: (created: PlannerEvent) => {
        this.setUrgency(`event-${created.id}`, this.eventForm.urgency);
        if (!this.eventForm.startTime) this.setUnscheduled(created.id, true);
        if (!this.editingEvent && this.eventForm.repeat !== 'none' && this.eventForm.repeatUntil) {
          this.createRepeatSeries(created, this.eventForm.repeat, this.eventForm.repeatUntil);
          return;
        }
        this.savingEvent = false; this.closeEventModal(); this.load();
      },
      error: e => { console.error(e); this.savingEvent = false; this.error = 'Não foi possível salvar o ímã.'; this.cdr.detectChanges(); }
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
      if (index >= dates.length) { this.savingEvent = false; this.closeEventModal(); this.load(); return; }
      this.api.createEvent({
        title: base.title, description: base.description ?? '', eventDate: dates[index],
        startTime: base.startTime, endTime: base.endTime, icon: base.icon ?? '📌',
        urgency: base.urgency ?? this.eventForm.urgency, completed: false
      }).subscribe({
        next: created => { this.setUnscheduled(created.id, false); next(index + 1); },
        error: e => { console.error(e); this.savingEvent = false; this.error = 'O primeiro compromisso foi salvo, mas não foi possível concluir todas as repetições.'; this.cdr.detectChanges(); }
      });
    };
    next(0);
  }

  deleteEvent() {
    if (!this.editingEvent || this.savingEvent) return;
    this.savingEvent = true;
    this.api.deleteEvent(this.editingEvent.id).subscribe({
      next: () => { this.savingEvent = false; this.closeEventModal(); this.load(); },
      error: e => { console.error(e); this.savingEvent = false; this.error = 'Não foi possível excluir o compromisso.'; this.cdr.detectChanges(); }
    });
  }

  formatTime(value?: string | null) { return value?.slice(0, 5) ?? ''; }

  urgencyLabel(value: Urgency) {
    return value === 'good' ? 'Flexível' : value === 'attention' ? 'Importante' : 'Essencial, não pode faltar';
  }

  private getUrgency(key: string): Urgency {
    if (typeof window === 'undefined') return 'good';
    const value = window.localStorage.getItem(`planner-urgency-${key}`);
    return value === 'attention' || value === 'no-delay' ? value : 'good';
  }

  private setUrgency(key: string, value: Urgency) {
    if (typeof window !== 'undefined') window.localStorage.setItem(`planner-urgency-${key}`, value);
  }

  private isUnscheduledEvent(id: number) {
    if (typeof window === 'undefined') return false;
    return window.localStorage.getItem(`planner-unscheduled-${id}`) === 'true';
  }

  private setUnscheduled(id: number, value: boolean) {
    if (typeof window !== 'undefined') window.localStorage.setItem(`planner-unscheduled-${id}`, String(value));
  }

  private setUnscheduledDate(id: number, date: string) {
    if (typeof window !== 'undefined') window.localStorage.setItem(`planner-unscheduled-date-${id}`, date);
  }
}
