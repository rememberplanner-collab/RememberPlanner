import { ChangeDetectorRef, Component, ElementRef, HostListener, ViewChild, inject } from '@angular/core';
import { forkJoin, timeout } from 'rxjs';
import { FormsModule } from '@angular/forms';
import { RouterLink } from '@angular/router';
import { MatIconModule } from '@angular/material/icon';
import { WeeklyPlanner } from '../weekly-planner/weekly-planner';
import {
  ApiService,
  Dashboard,
  DailyGoal,
  HabitDay,
  MoodEntry,
  MoodType,
  MedicationDay,
  PlannerEvent,
  Priority,
  RecurringMagnetTemplate
} from '../../core/api.service';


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
}

interface WeekDay {
  date: string;
  shortName: string;
  number: string;
  isToday: boolean;
}

interface MoodTimelineDay {
  date: string;
  label: string;
  entries: MoodEntry[];
}

interface MoodChartSegment {
  mood: MoodType;
  count: number;
  height: number;
}

interface MoodChartDay {
  date: string;
  label: string;
  day: string;
  total: number;
  segments: MoodChartSegment[];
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

interface HabitMonthDay {
  day: number;
  date: string;
  isToday: boolean;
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
  selector: 'app-today',
  standalone: true,
  imports: [MatIconModule, FormsModule, RouterLink, WeeklyPlanner],
  templateUrl: './today.html',
  styleUrl: './today.scss'
})
export class Today {
  private api = inject(ApiService);
  private cdr = inject(ChangeDetectorRef);

  data: Dashboard | null = null;

  get greeting(): string {
    const hour = new Date().getHours();

    if (hour >= 5 && hour < 12) {
      return 'Bom dia';
    }

    if (hour >= 12 && hour < 18) {
      return 'Boa tarde';
    }

    return 'Boa noite';
  }
  loading = true;
  error = '';
  refreshError = '';
  recurringMagnetsError = '';

  agendaHours = Array.from({ length: 15 }, (_, i) => i + 7);
  agendaDate = this.api.isoToday();
  dayMood: MoodType | '' = '';
  moodEntries: MoodEntry[] = [];
  moodHistoryLoading = true;
  moodHistoryError = '';
  moodActionError = '';
  moodSaving = false;
  editingMoodEntryId: number | null = null;
  editingMoodValue: MoodType = 'happy';
  showAllMoodEntries = false;
  readonly moodOptions: { mood: MoodType; emoji: string; label: string }[] = [
    { mood: 'happy', emoji: '😄', label: 'Feliz' },
    { mood: 'sad', emoji: '😢', label: 'Triste' },
    { mood: 'apathetic', emoji: '😑', label: 'Apática' },
    { mood: 'anxious', emoji: '😰', label: 'Ansiosa' },
    { mood: 'angry', emoji: '😠', label: 'Estressada' },
    { mood: 'fatigued', emoji: '😴', label: 'Fadigada' }
  ];
  undoMessage = '';
  private lastDeletedEvent: { event: PlannerEvent; urgency: Urgency; unscheduled: boolean } | null = null;
  showEventModal = false;
  savingEvent = false;
  editingEvent: PlannerEvent | null = null;
  creatingRecurringMagnet = false;
  showUrgencyField = false;
  newPriorityTitle = '';
  savingPriority = false;
  deletingPriorityId: number | null = null;
  eventForm: EventForm = this.emptyEventForm();

  boardItems: BoardItem[] = [];
  weekDays: WeekDay[] = [];
  weekStart = this.startOfWeek(this.api.isoToday());
  private draggedBoardId: string | null = null;
  private draggedRecurringId: string | null = null;
  trashActive = false;
  showRecurringMagnets = false;
  selectedBoardId: string | null = null;
  selectedRecurringId: string | null = null;
  savingRecurringId: string | null = null;

  screenPreferences = {
    agenda: true,
    medications: true,
    habits: true,
    weeklyPlanner: true,
    homeOrder: 'weekly' as 'board' | 'weekly'
  };
  showScreenPreferences = false;
  medicationAlarmVisible = false;
  medicationAlarmMessage = '';
  medicationAlarmMedicationId: number | null = null;
  private medicationAlarmTimer: number | null = null;
  private medicationAlarmKey = '';
  private lastMedicationAlarmRefresh = 0;

  habitMonthDays: HabitMonthDay[] = [];
  habitCompletionMap: Record<number, string[]> = {};

  @ViewChild('habitTrackerScroll') private habitTrackerScroll?: ElementRef<HTMLDivElement>;
  @ViewChild('moodChartScroll') private moodChartScroll?: ElementRef<HTMLDivElement>;

  recurringMagnets: RecurringMagnet[] = [
    { id: 'limpar-sala', title: 'Limpar sala', icon: '🧹', description: 'Tarefa recorrente', urgency: 'good' },
    { id: 'consulta', title: 'Consulta', icon: '🩺', description: 'Compromisso recorrente', urgency: 'attention' },
    { id: 'exame', title: 'Exame', icon: '🧪', description: 'Compromisso recorrente', urgency: 'no-delay' },
    { id: 'mercado', title: 'Mercado', icon: '🛒', description: 'Tarefa recorrente', urgency: 'good' },
    { id: 'academia', title: 'Academia', icon: '🏃', description: 'Atividade recorrente', urgency: 'good' }
  ];

  openRedRecurringMagnet(preset: RecurringMagnet) {
    if (this.savingRecurringId) return;

    this.creatingRecurringMagnet = false;
    this.showUrgencyField = false;
    this.editingEvent = null;
    this.eventForm = {
      title: preset.title,
      description: preset.description,
      eventDate: this.data?.date ?? this.agendaDate ?? this.api.isoToday(),
      startTime: '',
      endTime: '',
      icon: preset.icon,
      urgency: 'no-delay',
      repeat: 'none',
      repeatUntil: ''
    };
    this.showEventModal = true;
  }

  addRecurringToAgenda(preset: RecurringMagnet) {
    if (this.savingRecurringId) return;

    this.savingRecurringId = preset.id;
    this.api.createEvent({
      title: preset.title,
      description: preset.description,
      eventDate: this.agendaDate,
      startTime: preset.startTime || null,
      endTime: preset.endTime || null,
      icon: preset.icon,
      urgency: preset.urgency,
      completed: false
    }).subscribe({
      next: (created: PlannerEvent) => {
        this.setUrgency(`event-${created.id}`, preset.urgency);

        this.savingRecurringId = null;
        this.load();
      },
      error: error => {
        console.error('Erro ao adicionar ímã recorrente à agenda:', error);
        this.savingRecurringId = null;
        this.error = 'Não foi possível adicionar esse ímã à agenda.';
        this.cdr.detectChanges();
      }
    });
  }

  toggleRecurringMagnets() {
    this.showRecurringMagnets = !this.showRecurringMagnets;
  }

  setDayMood(mood: MoodType) {
    if (this.moodSaving) return;
    this.moodSaving = true;
    this.moodActionError = '';
    const recordedAt = this.agendaDate === this.api.isoToday()
      ? undefined
      : new Date(`${this.agendaDate}T${new Date().toTimeString().slice(0, 8)}`).toISOString();

    this.api.createMoodEntry({
      mood,
      clientId: this.newMoodClientId(),
      ...(recordedAt ? { recordedAt } : {})
    }).subscribe({
      next: entry => {
        this.moodEntries = [...this.moodEntries, entry]
          .sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt));
        this.dayMood = this.latestMoodForDate(this.agendaDate);
        this.moodSaving = false;
        this.cdr.detectChanges();
        this.scrollMoodChartToToday();
      },
      error: error => {
        console.error('Erro ao registrar sentimento:', error);
        this.moodActionError = 'Não foi possível salvar esse registro. Tente novamente.';
        this.moodSaving = false;
        this.cdr.detectChanges();
      }
    });
  }

  private loadDayMood(date: string) {
    this.dayMood = this.latestMoodForDate(date);
  }

  private latestMoodForDate(date: string): MoodType | '' {
    return this.moodEntries.find(entry =>
      this.api.localIsoDate(new Date(entry.recordedAt)) === date
    )?.mood ?? '';
  }

  private newMoodClientId(): string {
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      return crypto.randomUUID();
    }
    return `mood-${Date.now()}-${Math.random().toString(36).slice(2)}`;
  }

  private loadMoodHistory() {
    if (typeof window === 'undefined') {
      this.fetchMoodHistory();
      return;
    }

    const legacyEntries: { date: string; mood: MoodType }[] = [];
    for (let index = 0; index < window.localStorage.length; index++) {
      const key = window.localStorage.key(index);
      const match = key?.match(/^planner-day-mood-(\d{4}-\d{2}-\d{2})$/);
      if (!key || !match || window.localStorage.getItem(`planner-mood-legacy-imported-${match[1]}`) === 'true') continue;

      const date = new Date(`${match[1]}T12:00:00`);
      if (Number.isNaN(date.getTime()) || this.api.localIsoDate(date) !== match[1]) continue;

      const value = window.localStorage.getItem(key);
      const mood = this.normalizeMood(value);
      if (mood) legacyEntries.push({ date: match[1], mood });
    }

    const migrateNext = (index: number) => {
      if (index >= legacyEntries.length) {
        this.fetchMoodHistory();
        return;
      }

      const legacy = legacyEntries[index];
      this.api.createMoodEntry({
        mood: legacy.mood,
        clientId: `legacy-${legacy.date}`,
        recordedAt: new Date(`${legacy.date}T12:00:00`).toISOString()
      }).subscribe({
        next: () => {
          window.localStorage.setItem(`planner-mood-legacy-imported-${legacy.date}`, 'true');
          migrateNext(index + 1);
        },
        error: error => {
          console.error('Erro ao migrar registro antigo de sentimento:', error);
          this.moodHistoryError = 'Não foi possível sincronizar alguns registros antigos. Eles continuam salvos neste navegador.';
          this.fetchMoodHistory();
        }
      });
    };

    migrateNext(0);
  }

  private fetchMoodHistory() {
    this.moodHistoryLoading = true;
    this.api.moodEntries().subscribe({
      next: entries => {
        this.moodEntries = entries.sort((a, b) => Date.parse(b.recordedAt) - Date.parse(a.recordedAt));
        this.dayMood = this.latestMoodForDate(this.agendaDate);
        this.moodHistoryLoading = false;
        this.cdr.detectChanges();
        this.scrollMoodChartToToday();
      },
      error: error => {
        console.error('Erro ao carregar histórico de sentimentos:', error);
        this.moodHistoryError ||= 'Não foi possível carregar seu histórico de sentimentos.';
        this.moodHistoryLoading = false;
        this.cdr.detectChanges();
      }
    });
  }

  scrollMoodChartToToday() {
    if (typeof window === 'undefined') return;

    window.requestAnimationFrame(() => {
      const scroller = this.moodChartScroll?.nativeElement;
      if (!scroller) return;
      scroller.scrollLeft = Math.max(0, scroller.scrollWidth - scroller.clientWidth);
    });
  }

  private normalizeMood(value: string | null): MoodType | null {
    switch (value) {
      case 'good': return 'happy';
      case 'neutral': return 'apathetic';
      case 'heavy': return 'sad';
      case 'tired': return 'fatigued';
      case 'happy':
      case 'sad':
      case 'apathetic':
      case 'anxious':
      case 'angry':
      case 'fatigued':
        return value;
      default:
        return null;
    }
  }

  get moodTimeline(): MoodTimelineDay[] {
    const entries = this.showAllMoodEntries ? this.moodEntries : this.moodEntries.slice(0, 20);
    const days = new Map<string, MoodEntry[]>();
    for (const entry of entries) {
      const date = this.api.localIsoDate(new Date(entry.recordedAt));
      const dayEntries = days.get(date) ?? [];
      dayEntries.push(entry);
      days.set(date, dayEntries);
    }
    return [...days.entries()].map(([date, dayEntries]) => ({
      date,
      label: this.moodDateLabel(date),
      entries: dayEntries
    }));
  }

  get moodChartDays(): MoodChartDay[] {
    const totals = new Map<string, Record<MoodType, number>>();
    for (let offset = 13; offset >= 0; offset--) {
      const date = new Date();
      date.setHours(12, 0, 0, 0);
      date.setDate(date.getDate() - offset);
      totals.set(this.api.localIsoDate(date), {
        happy: 0,
        sad: 0,
        apathetic: 0,
        anxious: 0,
        angry: 0,
        fatigued: 0
      });
    }

    for (const entry of this.moodEntries) {
      const date = this.api.localIsoDate(new Date(entry.recordedAt));
      const counts = totals.get(date);
      if (counts) counts[entry.mood]++;
    }

    const maximum = Math.max(1, ...[...totals.values()].map(counts =>
      Object.values(counts).reduce((sum, count) => sum + count, 0)
    ));

    return [...totals.entries()].map(([date, counts]) => {
      const total = Object.values(counts).reduce((sum, count) => sum + count, 0);
      return {
        date,
        label: this.moodDateLabel(date),
        day: String(new Date(`${date}T12:00:00`).getDate()),
        total,
        segments: this.moodOptions.map(option => ({
          mood: option.mood,
          count: counts[option.mood],
          height: counts[option.mood] / maximum * 100
        }))
      };
    });
  }

  private moodDateLabel(date: string): string {
    return new Intl.DateTimeFormat('pt-BR', { day: 'numeric', month: 'long' })
      .format(new Date(`${date}T12:00:00`));
  }

  moodTimeLabel(recordedAt: string): string {
    return new Intl.DateTimeFormat('pt-BR', { hour: '2-digit', minute: '2-digit' })
      .format(new Date(recordedAt));
  }

  moodEmoji(mood: MoodType): string {
    return this.moodOptions.find(option => option.mood === mood)?.emoji ?? '';
  }

  moodLabel(mood: MoodType): string {
    return this.moodOptions.find(option => option.mood === mood)?.label ?? '';
  }

  editMoodEntry(entry: MoodEntry) {
    this.editingMoodEntryId = entry.id;
    this.editingMoodValue = entry.mood;
    this.moodActionError = '';
  }

  cancelMoodEdit() {
    this.editingMoodEntryId = null;
  }

  saveMoodEdit() {
    const id = this.editingMoodEntryId;
    if (id === null || this.moodSaving) return;

    this.moodSaving = true;
    this.moodActionError = '';
    this.api.updateMoodEntry(id, this.editingMoodValue).subscribe({
      next: updated => {
        this.moodEntries = this.moodEntries.map(entry => entry.id === id ? updated : entry);
        this.dayMood = this.latestMoodForDate(this.agendaDate);
        this.editingMoodEntryId = null;
        this.moodSaving = false;
        this.cdr.detectChanges();
      },
      error: error => {
        console.error('Erro ao editar registro de sentimento:', error);
        this.moodActionError = 'Não foi possível editar esse registro. Tente novamente.';
        this.moodSaving = false;
        this.cdr.detectChanges();
      }
    });
  }

  @HostListener('window:planner-events-changed')
  refreshAfterEventChange() {
    this.load();
  }

  @HostListener('window:planner-recurring-magnets-changed')
  refreshRecurringMagnets() {
    this.loadRecurringMagnets();
  }

  @HostListener('window:open-screen-preferences')
  toggleScreenPreferences() {
    this.showScreenPreferences = !this.showScreenPreferences;
  }

  closeScreenPreferences() {
    this.showScreenPreferences = false;
    this.saveScreenPreferences();
  }

  private loadScreenPreferences() {
    if (typeof window === 'undefined') return;
    try {
      const saved = window.localStorage.getItem('planner-screen-preferences-v3');
      if (!saved) return;
      const parsed = JSON.parse(saved);
      this.screenPreferences = {
        agenda: true,
        medications: parsed.medications !== false,
        habits: parsed.habits !== false,
        weeklyPlanner: parsed.weeklyPlanner !== false,
        homeOrder: parsed.homeOrder === 'weekly' ? 'weekly' : 'board'
      };
    } catch {
      // Mantém as preferências padrão.
    }
  }

  private saveScreenPreferences() {
    if (typeof window === 'undefined') return;
    window.localStorage.setItem(
      'planner-screen-preferences-v3',
      JSON.stringify(this.screenPreferences)
    );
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

  private buildBoardItems(data: Dashboard, events: PlannerEvent[]) {
    const items: BoardItem[] = events.map(event => ({
      id: `event-${event.id}`,
      title: event.title,
      kind: 'Compromisso',
      icon: event.icon || '📌',
      urgency: this.getUrgency(`event-${event.id}`),
      date: event.eventDate,
      time: event.startTime ? this.formatTime(event.startTime) : undefined,
      eventId: event.id
    }));

    if (data.date) {
      data.priorities.slice(0, 3).forEach(priority => {
        items.push({
          id: `priority-${priority.id}`,
          title: priority.title,
          kind: 'Atividade',
          icon: priority.completed ? '✅' : '🎯',
          urgency: priority.completed ? 'good' : 'attention',
          date: priority.priorityDate || data.date
        });
      });

    }

    this.boardItems = items;
  }

  boardItemsFor(date: string) {
    return this.boardItems
      .filter(item => item.date === date)
      .sort((a, b) => (a.time || '99:99').localeCompare(b.time || '99:99'));
  }

  dragAgendaEvent(eventItem: PlannerEvent, event: DragEvent) {
    const boardItem = this.boardItems.find(x => x.eventId === eventItem.id);
    if (boardItem) {
      this.dragBoard(boardItem, event);
      return;
    }

    this.draggedBoardId = null;
    this.draggedRecurringId = null;
    event.dataTransfer?.setData('text/plain', 'event:' + eventItem.id);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'move';
  }

  dragBoard(item: BoardItem, event: DragEvent) {
    this.draggedBoardId = item.id;
    this.draggedRecurringId = null;
    event.dataTransfer?.setData('text/plain', `board:${item.id}`);
    if (event.dataTransfer) {
      event.dataTransfer.effectAllowed = 'move';
      event.dataTransfer.dropEffect = 'move';
    }
  }

  dragRecurring(item: RecurringMagnet, event: DragEvent) {
    this.draggedRecurringId = item.id;
    this.draggedBoardId = null;
    event.dataTransfer?.setData('text/plain', `recurring:${item.id}`);
    if (event.dataTransfer) event.dataTransfer.effectAllowed = 'copy';
  }

  allowBoardDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();

    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = this.draggedRecurringId ? 'copy' : 'move';
    }
  }

  allowAgendaDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();

    if (event.dataTransfer) {
      event.dataTransfer.dropEffect = this.draggedRecurringId ? 'copy' : 'move';
    }
  }

  dropAgenda(hour: number, event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();

    const rawId = event.dataTransfer?.getData('text/plain') || '';
    const recurringId = rawId.startsWith('recurring:')
      ? rawId.replace('recurring:', '')
      : this.draggedRecurringId;

    if (!recurringId) {
      const rawId = event.dataTransfer?.getData('text/plain') || '';
      const boardId = rawId.startsWith('board:') ? rawId.replace('board:', '') : this.draggedBoardId;
      const directEventId = rawId.startsWith('event:') ? Number(rawId.replace('event:', '')) : null;
      const item = boardId ? this.boardItems.find(x => x.id === boardId) : undefined;
      const eventId = item?.eventId ?? (directEventId && Number.isFinite(directEventId) ? directEventId : null);
      if (!eventId || !this.data) return;

      const original = this.data.events.find(x => x.id === eventId);
      if (!original) return;

      const startTime = String(hour).padStart(2, '0') + ':00';
      const durationMinutes = this.timeDifferenceMinutes(original.startTime, original.endTime);
      const endTime = durationMinutes > 0 ? this.addMinutes(startTime, durationMinutes) : startTime;

      this.api.updateEvent(eventId, {
        title: original.title,
        description: original.description ?? '',
        eventDate: this.data.date,
        startTime,
        endTime,
        icon: original.icon ?? '📌',
        urgency: original.urgency ?? 'good',
        completed: original.completed
      }).subscribe({
        next: updated => {
          const index = this.data!.events.findIndex(x => x.id === updated.id);
          if (index >= 0) this.data!.events[index] = updated;

          this.buildBoardItems(this.data!, this.data!.events);
          this.endBoardDrag();
          this.cdr.detectChanges();
        },
        error: error => {
          console.error('Erro ao mover compromisso no horário:', error);
          this.error = 'Não foi possível mover o compromisso para este horário.';
          this.endBoardDrag();
          this.cdr.detectChanges();
        }
      });
      return;
    }

    const preset = this.recurringMagnets.find(x => x.id === recurringId);
    if (!preset) return;

    const startTime = String(hour).padStart(2, '0') + ':00';

    this.api.createEvent({
      title: preset.title,
      description: preset.description,
      eventDate: this.data?.date ?? this.agendaDate,
      startTime,
      endTime: startTime,
      icon: preset.icon,
      urgency: preset.urgency,
      completed: false
    }).subscribe({
      next: (created: PlannerEvent) => {
        this.setUrgency(`event-${created.id}`, preset.urgency);

        this.draggedRecurringId = null;
        this.load();
      },
      error: error => {
        console.error('Erro ao soltar ímã recorrente na agenda:', error);
        this.error = 'Não foi possível adicionar esse ímã à agenda.';
        this.cdr.detectChanges();
      }
    });

    this.draggedRecurringId = null;
  }

  dropBoard(date: string, event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();

    const rawId = event.dataTransfer?.getData('text/plain') || '';
    const id = rawId.replace('board:', '');
    const recurringId = rawId.startsWith('recurring:')
      ? rawId.replace('recurring:', '')
      : this.draggedRecurringId;

    if (recurringId) {
      const preset = this.recurringMagnets.find(x => x.id === recurringId);
      if (!preset) return;

      this.api.createEvent({
        title: preset.title,
        description: preset.description,
        eventDate: date,
        startTime: preset.startTime || null,
        endTime: preset.endTime || null,
        icon: preset.icon,
        urgency: preset.urgency,
        completed: false
      }).subscribe({
        next: (created: PlannerEvent) => {
          this.setUrgency(`event-${created.id}`, preset.urgency);

          this.load();
        },
        error: e => {
          console.error('Erro ao criar ímã recorrente:', e);
          this.error = 'Não foi possível adicionar esse ímã.';
          this.cdr.detectChanges();
        }
      });

      this.draggedRecurringId = null;
      return;
    }

    const boardId = rawId.startsWith('board:') ? id : (this.draggedBoardId ?? rawId);
    if (!boardId) return;

    const item = this.boardItems.find(x => x.id === boardId);
    if (!item) return;

    if (item.eventId && this.data) {
      const original = this.data.events.find(x => x.id === item.eventId);

      if (original) {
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
          completed: original.completed
        }).subscribe({
          next: updated => {
            const index = this.data!.events.findIndex(x => x.id === updated.id);
            if (index >= 0) this.data!.events[index] = updated;
            this.buildBoardItems(this.data!, this.data!.events);
            this.cdr.detectChanges();
          },
          error: e => {
            console.error('Erro ao mover compromisso:', e);
            item.date = previousDate;
            this.error = 'Não foi possível mover o compromisso. Tente novamente.';
            this.cdr.detectChanges();
          }
        });
      }
    } else {
      item.date = date;
      this.cdr.detectChanges();
    }

    this.draggedBoardId = null;
  }
  allowTrashDrop(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.trashActive = true;
    if (event.dataTransfer) event.dataTransfer.dropEffect = 'move';
  }

  leaveTrashDrop() {
    this.trashActive = false;
  }

  dropInTrash(event: DragEvent) {
    event.preventDefault();
    event.stopPropagation();
    this.trashActive = false;

    const rawId = event.dataTransfer?.getData('text/plain') || '';
    const boardId = rawId.startsWith('board:')
      ? rawId.replace('board:', '')
      : this.draggedBoardId;

    if (!boardId) {
      this.endBoardDrag();
      return;
    }

    const item = this.boardItems.find(x => x.id === boardId);
    if (!item?.eventId) {
      this.endBoardDrag();
      return;
    }

    const original = this.data?.events.find(x => x.id === item.eventId);
    if (!original) {
      this.endBoardDrag();
      return;
    }

    this.api.deleteEvent(item.eventId).subscribe({
      next: () => {
        this.lastDeletedEvent = {
          event: { ...original },
          urgency: this.getUrgency(`event-${original.id}`),
          unscheduled: this.isUnscheduledEvent(original.id)
        };
        this.undoMessage = `“${original.title}” foi para a lixeira.`;
        this.endBoardDrag();
        this.load();
      },
      error: e => {
        console.error('Erro ao excluir ímã:', e);
        this.error = 'Não foi possível excluir o ímã. Tente novamente.';
        this.endBoardDrag();
        this.cdr.detectChanges();
      }
    });
  }

  endBoardDrag() {
    this.draggedBoardId = null;
    this.draggedRecurringId = null;
  }

  undoLastDelete() {
    const deleted = this.lastDeletedEvent;
    if (!deleted || this.savingEvent) return;

    this.savingEvent = true;
    this.api.createEvent({
      title: deleted.event.title,
      description: deleted.event.description ?? '',
      eventDate: deleted.event.eventDate,
      startTime: deleted.event.startTime || null,
      endTime: deleted.event.endTime || null,
      icon: deleted.event.icon ?? '📌',
      urgency: deleted.urgency,
      completed: deleted.event.completed
    }).subscribe({
      next: (restored: PlannerEvent) => {
        this.setUrgency(`event-${restored.id}`, deleted.urgency);

        this.lastDeletedEvent = null;
        this.undoMessage = '';
        this.savingEvent = false;
        this.load();
      },
      error: error => {
        console.error('Erro ao restaurar ímã:', error);
        this.savingEvent = false;
        this.error = 'Não foi possível restaurar o ímã.';
        this.cdr.detectChanges();
      }
    });
  }

  selectMagnetForPlacement(item: BoardItem, event?: MouseEvent) {
    event?.stopPropagation();
    this.selectedBoardId = item.id;
    this.selectedRecurringId = null;
  }

  selectRecurringForPlacement(item: RecurringMagnet, event?: MouseEvent) {
    event?.stopPropagation();
    this.selectedRecurringId = item.id;
    this.selectedBoardId = null;
  }

  cancelMagnetPlacement() {
    this.selectedBoardId = null;
    this.selectedRecurringId = null;
  }

  placeSelectedMagnet(date: string, event?: MouseEvent) {
    event?.stopPropagation();

    if (this.selectedRecurringId) {
      const preset = this.recurringMagnets.find(x => x.id === this.selectedRecurringId);
      if (!preset) return;

      this.api.createEvent({
        title: preset.title,
        description: preset.description,
        eventDate: date,
        startTime: preset.startTime || null,
        endTime: preset.endTime || null,
        icon: preset.icon,
        urgency: preset.urgency,
        completed: false
      }).subscribe({
        next: (created: PlannerEvent) => {
          this.setUrgency(`event-${created.id}`, preset.urgency);

          this.cancelMagnetPlacement();
          this.load();
        },
        error: error => {
          console.error('Erro ao posicionar ímã recorrente:', error);
          this.error = 'Não foi possível colocar esse ímã nesse dia.';
          this.cdr.detectChanges();
        }
      });
      return;
    }

    if (this.selectedBoardId) {
      const item = this.boardItems.find(x => x.id === this.selectedBoardId);
      if (!item?.eventId || !this.data) return;

      const original = this.data.events.find(x => x.id === item.eventId);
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
        completed: original.completed
      }).subscribe({
        next: updated => {
          const index = this.data!.events.findIndex(x => x.id === updated.id);
          if (index >= 0) this.data!.events[index] = updated;
          this.buildBoardItems(this.data!, this.data!.events);
          this.cancelMagnetPlacement();
          this.cdr.detectChanges();
        },
        error: error => {
          console.error('Erro ao posicionar ímã:', error);
          item.date = previousDate;
          this.error = 'Não foi possível mover o ímã. Tente novamente.';
          this.cancelMagnetPlacement();
          this.cdr.detectChanges();
        }
      });
    }
  }

  openBoardItem(item: BoardItem) {
    if (!item.eventId || !this.data) return;
    const event = this.data.events.find(x => x.id === item.eventId);
    if (event) this.openEvent(event, true);
  }

  openNewEventForDate(date: string) {
    this.openNewMagnet(date);
  }

  selectAgendaDay(date: string) {
    this.agendaDate = date;
    const insideCurrentWeek = this.weekDays.some(day => day.date === date);

    if (!insideCurrentWeek) {
      this.weekStart = this.startOfWeek(date);
      this.buildWeekDays();
    }

    this.loadAgendaDate(date);
  }

  openNewMagnet(date?: string) {
    this.creatingRecurringMagnet = false;
    this.showUrgencyField = false;
    this.editingEvent = null;
    this.eventForm = {
      title: '',
      description: '',
      eventDate: date ?? this.data?.date ?? this.api.isoToday(),
      startTime: '',
      endTime: '',
      icon: '📌',
      urgency: 'good',
      repeat: 'none',
      repeatUntil: ''
    };
    this.showEventModal = true;
  }

  changeAgendaDay(days: number) {
    const d = new Date(`${this.agendaDate}T12:00:00`);
    d.setDate(d.getDate() + days);
    this.selectAgendaDay(this.api.localIsoDate(d));
  }

  isAgendaToday() {
    return this.data?.date === this.api.isoToday();
  }

  private loadAgendaDate(date: string) {
    this.agendaDate = date;
    this.loadDayMood(date);
    if (!this.data) this.loading = true;
    this.error = '';
    this.refreshError = '';
    const start = this.weekDays[0]?.date ?? this.weekStart;
    const end = this.weekDays[6]?.date ?? this.weekStart;
    forkJoin({
      dashboard: this.api.today(date),
      events: this.api.eventRange(start, end)
    }).subscribe({
      next: ({ dashboard, events }) => {
        this.data = { ...dashboard, events };
        this.buildBoardItems(this.data, events);
        this.loadHabitMonthCompletions();
        this.loading = false;
        this.refreshError = '';
        this.cdr.detectChanges();
      },
      error: e => {
        console.error(e);
        const message = 'Não foi possível carregar esse dia.';
        if (this.data) {
          this.refreshError = message;
          this.agendaDate = this.data.date;
          this.loadDayMood(this.data.date);
        } else {
          this.error = message;
        }
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  changeWeek(days: number) {
    const d = new Date(`${this.weekStart}T12:00:00`);
    d.setDate(d.getDate() + days);
    this.weekStart = this.api.localIsoDate(d);
    this.agendaDate = this.weekStart;
    this.load();
  }

  weekLabel() {
    if (!this.weekDays.length) return '';
    const start = new Date(`${this.weekDays[0].date}T12:00:00`);
    const end = new Date(`${this.weekDays[6].date}T12:00:00`);
    const s = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short' }).format(start).replace('.', '');
    const e = new Intl.DateTimeFormat('pt-BR', { day: '2-digit', month: 'short', year: 'numeric' }).format(end).replace('.', '');
    return `${s} — ${e}`;
  }

  private startOfWeek(date: string) {
    const d = new Date(`${date}T12:00:00`);
    d.setDate(d.getDate() - d.getDay());
    return this.api.localIsoDate(d);
  }

  constructor() {
    this.buildWeekDays();
    this.buildHabitMonth();
    this.loadScreenPreferences();
    this.loadDayMood(this.agendaDate);
    this.loadMoodHistory();
    this.load();
    this.loadRecurringMagnets();
    this.startMedicationAlarmWatcher();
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

  private startMedicationAlarmWatcher() {
    if (typeof window === 'undefined') return;
    this.checkMedicationAlarm(true);
    this.medicationAlarmTimer = window.setInterval(() => this.checkMedicationAlarm(), 15000);
  }

  private checkMedicationAlarm(forceRefresh = false) {
    const now = new Date();
    const today = this.api.isoToday();

    // Atualiza os medicamentos do Planner periodicamente. Isso também cobre
    // o caso em que um medicamento foi criado em outra aba/tela.
    if (forceRefresh || now.getTime() - this.lastMedicationAlarmRefresh >= 15000) {
      this.lastMedicationAlarmRefresh = now.getTime();
      this.api.today(today).subscribe({
        next: dashboard => {
          this.data = this.data ? { ...this.data, medications: dashboard.medications } : dashboard;
          this.checkMedicationAlarm(false);
        },
        error: error => console.error('Erro ao atualizar medicamentos do alarme:', error)
      });
      return;
    }

    const medications = this.data?.medications ?? [];
    if (!medications.length) return;

    const nowMinutes = now.getHours() * 60 + now.getMinutes();

    const due = medications.find(m => {
      if (m.taken) return false;

      const raw = String(m.time || '').slice(0, 5);
      const match = /^(\\d{2}):(\\d{2})$/.exec(raw);
      if (!match) return false;

      const medicationMinutes = Number(match[1]) * 60 + Number(match[2]);
      // Janela de 2 minutos evita perder o alarme se o navegador atrasar
      // o intervalo ou a página estiver ocupada no minuto exato.
      return medicationMinutes <= nowMinutes && medicationMinutes >= nowMinutes - 2;
    });

    if (!due) return;

    const scheduledTime = String(due.time || '').slice(0, 5);
    const key = `${today}-${due.id}-${scheduledTime}`;
    if (this.medicationAlarmKey === key) return;

    this.medicationAlarmKey = key;
    this.medicationAlarmMedicationId = due.id;
    this.medicationAlarmMessage = `Hora de tomar ${due.name}`;
    this.medicationAlarmVisible = true;
    this.cdr.detectChanges();

    if (typeof Notification !== 'undefined' && Notification.permission === 'granted') {
      try {
        new Notification('💊 Hora do medicamento', {
          body: due.name,
          tag: `planner-medication-${due.id}-${today}-${scheduledTime}`,
          requireInteraction: true
        });
      } catch {}
    }
  }

  dismissMedicationAlarm() {
    this.medicationAlarmVisible = false;
    this.medicationAlarmMedicationId = null;
    this.cdr.detectChanges();
  }

  takeMedicationFromAlarm() {
    const id = this.medicationAlarmMedicationId;
    if (!id) return;
    this.api.toggleMedication(id, this.api.isoToday()).subscribe({
      next: () => {
        this.dismissMedicationAlarm();
        this.load();
      },
      error: error => {
        console.error('Erro ao marcar medicamento pelo alarme:', error);
        this.error = 'Não foi possível marcar o medicamento como tomado.';
        this.cdr.detectChanges();
      }
    });
  }

  private buildHabitMonth() {
    const today = new Date();
    const year = today.getFullYear();
    const month = today.getMonth();
    const totalDays = new Date(year, month + 1, 0).getDate();

    this.habitMonthDays = Array.from({ length: totalDays }, (_, index) => {
      const day = index + 1;
      const date = this.api.localIsoDate(new Date(year, month, day));
      return { day, date, isToday: date === this.api.isoToday() };
    });
  }

  private loadHabitMonthCompletions(focusToday = false) {
    if (!this.habitMonthDays.length) return;

    forkJoin(
      this.habitMonthDays.map(day => this.api.habitCompletions(day.date))
    ).subscribe({
      next: responses => {
        const map: Record<number, string[]> = {};

        responses.forEach((completions, index) => {
          const date = this.habitMonthDays[index].date;
          completions.forEach(completion => {
            const habitId = completion.habit?.id;
            if (!habitId) return;
            if (!map[habitId]) map[habitId] = [];
            map[habitId].push(date);
          });
        });

        this.habitCompletionMap = map;
        this.cdr.detectChanges();
        if (focusToday) this.focusHabitToday();
      },
      error: error => {
        console.error('Erro ao carregar conclusões dos hábitos:', error);
      }
    });
  }

  private focusHabitToday() {
    if (typeof window === 'undefined') return;

    window.setTimeout(() => {
      const container = this.habitTrackerScroll?.nativeElement;
      const today = container?.querySelector<HTMLElement>('.habit-date.today');

      if (!container || !today) return;

      // Centraliza o dia de hoje no quadro.
      // Assim, se hoje for dia 5, o quadro abre mostrando o dia 5
      // como referência, em vez de sempre começar no dia 1.
      const containerRect = container.getBoundingClientRect();
      const todayRect = today.getBoundingClientRect();

      const target =
        container.scrollLeft +
        (todayRect.left - containerRect.left) -
        container.clientWidth / 2 +
        todayRect.width / 2;

      container.scrollTo({
        left: Math.max(0, target),
        behavior: 'auto'
      });
    }, 50);
  }

  habitCompleted(habitId: number, date: string) {
    return this.habitCompletionMap[habitId]?.includes(date) ?? false;
  }

  isFutureHabitDate(date: string) {
    return date > this.api.isoToday();
  }

  habitColor(index: number) {
    const colors = ['#c8a7d8', '#9fa6dc', '#d8b94d', '#62b978', '#e39a78', '#8073c7', '#d18bad', '#a98bce'];
    return colors[index % colors.length];
  }

  toggleHabitDay(habit: HabitDay, date: string) {
    if (this.isFutureHabitDate(date)) return;

    const wasCompleted = this.habitCompleted(habit.id, date);

    if (!this.habitCompletionMap[habit.id]) this.habitCompletionMap[habit.id] = [];

    if (wasCompleted) {
      this.habitCompletionMap[habit.id] = this.habitCompletionMap[habit.id].filter(item => item !== date);
    } else {
      this.habitCompletionMap[habit.id] = [...this.habitCompletionMap[habit.id], date];
    }

    this.api.toggleHabit(habit.id, date).subscribe({
      error: error => {
        console.error('Erro ao atualizar hábito:', error);
        if (wasCompleted) {
          this.habitCompletionMap[habit.id] = [...(this.habitCompletionMap[habit.id] ?? []), date];
        } else {
          this.habitCompletionMap[habit.id] = (this.habitCompletionMap[habit.id] ?? []).filter(item => item !== date);
        }
        this.cdr.detectChanges();
      }
    });
  }

  load() {
    const initialLoad = !this.data;
    if (initialLoad) this.loading = true;
    this.error = '';
    this.refreshError = '';

    const start = this.weekDays[0]?.date ?? this.weekStart;
    const end = this.weekDays[6]?.date ?? this.weekStart;

    forkJoin({
      dashboard: this.api.today(this.agendaDate),
      events: this.api.eventRange(start, end)
    }).subscribe({
      next: ({ dashboard, events }) => {
        this.data = { ...dashboard, events };
        this.buildWeekDays();
        this.buildBoardItems(this.data, events);
        // Recarrega as conclusões do mês para manter a grade de hábitos
        // da tela inicial sincronizada com a página /habits.
        this.loadHabitMonthCompletions(initialLoad);
        this.loading = false;
        this.refreshError = '';
        this.cdr.detectChanges();
      },
      error: e => {
        console.error(e);
        const message = 'Não foi possível carregar o planejamento da semana. Verifique se o Spring Boot está rodando na porta 8080.';
        if (this.data) this.refreshError = message;
        else this.error = message;
        this.loading = false;
        this.cdr.detectChanges();
      }
    });
  }

  openNewEvent(hour?: number) {
    this.creatingRecurringMagnet = false;
    this.showUrgencyField = true;
    const date = this.data?.date ?? this.api.isoToday();
    const start = `${String(hour ?? new Date().getHours()).padStart(2, '0')}:00`;
    this.editingEvent = null;
    this.eventForm = {
      title: '',
      description: '',
      eventDate: date,
      startTime: start,
      endTime: this.addHour(start),
      icon: '📌',
      urgency: 'good', repeat: 'none', repeatUntil: ''
    };
    this.showEventModal = true;
  }

  openEvent(event: PlannerEvent, fromBoard = false) {
    this.creatingRecurringMagnet = false;
    this.showUrgencyField = true;
    this.editingEvent = event;
    this.eventForm = {
      title: event.title ?? '',
      description: event.description ?? '',
      eventDate: event.eventDate ?? this.data?.date ?? this.api.isoToday(),
      startTime: event.startTime ? this.formatTime(event.startTime) : '',
      endTime: event.endTime ? this.formatTime(event.endTime) : (event.startTime ? this.addHour(this.formatTime(event.startTime)) : ''),
      icon: event.icon ?? '📌',
      urgency: this.getUrgency(`event-${event.id}`), repeat: 'none', repeatUntil: ''
    };
    this.showEventModal = true;
  }

  openNewRecurringMagnet() {
    this.creatingRecurringMagnet = true;
    this.showUrgencyField = true;
    this.editingEvent = null;
    this.recurringMagnetsError = '';
    this.eventForm = {
      title: '',
      description: 'Ímã recorrente',
      eventDate: this.api.isoToday(),
      startTime: '',
      endTime: '',
      icon: '📌',
      urgency: 'good', repeat: 'none', repeatUntil: ''
    };
    this.showEventModal = true;
  }

  closeEventModal() {
    this.savingEvent = false;
    this.savingRecurringId = null;
    this.showEventModal = false;
    this.editingEvent = null;
    this.creatingRecurringMagnet = false;
    this.showUrgencyField = false;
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

    this.savingEvent = true;
    const payload: Partial<PlannerEvent> = {
      title,
      description: this.eventForm.description.trim(),
      eventDate: this.eventForm.eventDate,
      startTime: this.eventForm.startTime || null,
      endTime: this.eventForm.endTime || null,
      icon: this.eventForm.icon || '📌',
      urgency: this.eventForm.urgency,
      completed: this.editingEvent?.completed ?? false
    };

    const request = this.editingEvent
      ? this.api.updateEvent(this.editingEvent.id, payload)
      : this.api.createEvent(payload);

    request.pipe(timeout(10000)).subscribe({
      next: (created: PlannerEvent) => {
        this.setUrgency(`event-${created.id}`, this.eventForm.urgency);

        if (!this.editingEvent && this.eventForm.repeat !== 'none' && this.eventForm.repeatUntil) {
          this.createRepeatSeries(created, this.eventForm.repeat, this.eventForm.repeatUntil);
          return;
        }

        this.savingEvent = false;
        this.showEventModal = false;
        this.editingEvent = null;
        this.creatingRecurringMagnet = false;
        this.showUrgencyField = false;
        this.load();
      },
      error: e => {
        console.error('Erro ao salvar compromisso:', e);
        this.savingEvent = false;
        this.error = 'Não foi possível salvar o compromisso. Verifique se o servidor está ligado e tente novamente.';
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

    const createNext = (index: number) => {
      if (index >= dates.length) {
        this.savingEvent = false;
        this.showEventModal = false;
        this.editingEvent = null;
        this.load();
        return;
      }
      this.api.createEvent({
        title: base.title,
        description: base.description ?? '',
        eventDate: dates[index],
        startTime: base.startTime,
        endTime: base.endTime,
        icon: base.icon ?? '📌',
        urgency: base.urgency ?? this.eventForm.urgency,
        completed: false
      }).subscribe({
        next: created => {

          createNext(index + 1);
        },
        error: error => {
          console.error('Erro ao criar repetição:', error);
          this.savingEvent = false;
          this.error = 'O primeiro compromisso foi salvo, mas não foi possível concluir todas as repetições.';
          this.cdr.detectChanges();
        }
      });
    };
    createNext(0);
  }

  deleteEvent() {
    if (!this.editingEvent || this.savingEvent) return;
    this.savingEvent = true;
    const deleted = { ...this.editingEvent };
    this.api.deleteEvent(this.editingEvent.id).subscribe({
      next: () => {
        this.lastDeletedEvent = {
          event: deleted,
          urgency: this.getUrgency(`event-${deleted.id}`),
          unscheduled: this.isUnscheduledEvent(deleted.id)
        };
        this.undoMessage = `“${deleted.title}” foi excluído.`;
        this.savingEvent = false;
        this.showEventModal = false;
        this.editingEvent = null;
        this.load();
      },
      error: e => {
        console.error('Erro ao excluir compromisso:', e);
        this.savingEvent = false;
        this.error = 'Não foi possível excluir o compromisso.';
        this.cdr.detectChanges();
      }
    });
  }

  addPriority() {
    const title = this.newPriorityTitle.trim();
    const date = this.data?.date ?? this.api.isoToday();
    if (!title || this.savingPriority || (this.data?.priorities?.length ?? 0) >= 3) return;

    this.savingPriority = true;
    this.api.createPriority({ title, priorityDate: date, completed: false }).subscribe({
      next: priority => {
        this.data = this.data ? { ...this.data, priorities: [...this.data.priorities, priority] } : this.data;
        this.newPriorityTitle = '';
        this.savingPriority = false;
        this.cdr.detectChanges();
      },
      error: error => {
        console.error('Erro ao criar prioridade:', error);
        this.savingPriority = false;
        this.error = 'Não foi possível adicionar a prioridade. Confira se o Spring Boot está rodando.';
        this.cdr.detectChanges();
      }
    });
  }

  deletePriority(priority: Priority) {
    if (this.deletingPriorityId !== null) return;
    const confirmed = window.confirm(`Excluir a prioridade "${priority.title}"?`);
    if (!confirmed) return;

    this.deletingPriorityId = priority.id;
    this.api.deletePriority(priority.id).subscribe({
      next: () => {
        this.data = this.data
          ? { ...this.data, priorities: this.data.priorities.filter(item => item.id !== priority.id) }
          : this.data;
        this.deletingPriorityId = null;
        this.cdr.detectChanges();
      },
      error: error => {
        console.error('Erro ao excluir prioridade:', error);
        this.deletingPriorityId = null;
        this.error = 'Não foi possível excluir a prioridade.';
        this.cdr.detectChanges();
      }
    });
  }

  eventMinuteOffset(event: PlannerEvent) {
    const time = this.formatTime(event.startTime);
    if (!time.includes(':')) return 0;
    const minutes = Number(time.split(':')[1]) || 0;
    return Math.round((minutes / 60) * 40);
  }

  eventsAtHour(hour: number) {
    const today = this.data?.date;
    if (!today) return [];

    return (this.data?.events ?? []).filter(event => {
      // Ímãs sem horário ficam apenas na lousa até que um horário seja definido.
      if (!event.startTime) return false;
      if (event.eventDate !== today) return false;

      const time = this.formatTime(event.startTime);
      return Number(time.split(':')[0]) === hour;
    });
  }

  hasEventsAtHour(hour: number) {
    return this.eventsAtHour(hour).length > 0;
  }

  formatTime(t?: string | null) {
    return t?.slice(0, 5) ?? '';
  }

  formatHour(hour: number) {
    return String(hour).padStart(2, '0');
  }

  formatDateHeader(date?: string) {
    if (!date) return '';
    const value = new Date(`${date}T12:00:00`);
    return new Intl.DateTimeFormat('pt-BR', {
      weekday: 'long',
      day: '2-digit',
      month: 'long',
      year: 'numeric'
    }).format(value);
  }

  formatDayNumber(date?: string) {
    if (!date) return '';
    return new Date(`${date}T12:00:00`).getDate().toString().padStart(2, '0');
  }

  formatMonthShort(date?: string) {
    if (!date) return '';
    return new Intl.DateTimeFormat('pt-BR', { month: 'short' })
      .format(new Date(`${date}T12:00:00`))
      .replace('.', '')
      .toUpperCase();
  }

  metricMinutes(type: string) {
    return this.data?.metrics.filter(x => x.type.toLowerCase() === type.toLowerCase()).reduce((s, x) => s + x.minutes, 0) ?? 0;
  }

  completedHabits() {
    return this.data?.habits.filter(x => x.completed).length ?? 0;
  }

  togglePriority(p: Priority) {
    this.api.updatePriority(p.id, { ...p, completed: !p.completed }).subscribe(() => this.load());
  }

  toggleDailyGoal(g: DailyGoal) {
    this.api.updateDailyGoal(g.id, { ...g, completed: !g.completed }).subscribe(() => this.load());
  }

  toggleHabit(h: HabitDay) {
    const date = this.data?.date ?? this.agendaDate;
    const previous = h.completed;
    h.completed = !previous;
    this.cdr.detectChanges();

    this.api.toggleHabit(h.id, date).subscribe({
      next: () => this.load(),
      error: error => {
        console.error('Erro ao marcar hábito:', error);
        h.completed = previous;
        this.error = 'Não foi possível atualizar este hábito. Tente novamente.';
        this.cdr.detectChanges();
      }
    });
  }

  toggleMedication(m: MedicationDay) {
    this.api.toggleMedication(m.id).subscribe(() => this.load());
  }

  saveQuickNote(content: string) {
    if (!content.trim()) return;
    this.api.createNote({ title: 'Nota rápida', content }).subscribe(() => {});
  }



  redActivitiesOfTheDay() {
    const today = this.data?.date;
    if (!today) return [];
    return this.boardItems.filter(item =>
      item.date === today &&
      item.urgency === 'no-delay'
    );
  }

  urgencyLabel(urgency: Urgency) {
    if (urgency === 'attention') return 'Importante';
    if (urgency === 'no-delay') return 'Essencial, não pode faltar';
    return 'Flexível';
  }

  private isUnscheduledEvent(id: number) {
    const event = this.data?.events.find(x => x.id === id);
    return event ? !event.startTime : false;
  }

  private getUrgency(id: string): Urgency {
    const match = id.match(/^event-(\d+)$/);
    if (match) {
      const event = this.data?.events.find(x => x.id === Number(match[1]));
      if (event?.urgency === 'good' || event?.urgency === 'attention' || event?.urgency === 'no-delay') {
        return event.urgency;
      }
    }
    return 'good';
  }

  private setUrgency(_id: string, _urgency: Urgency) {}

  private emptyEventForm(): EventForm {
    const date = this.api.isoToday();
    return {
      title: '',
      description: '',
      eventDate: date,
      startTime: '08:00',
      endTime: '09:00',
      icon: '📌',
      urgency: 'good',
      repeat: 'none',
      repeatUntil: ''
    };
  }

  private addHour(time: string) {
    const [hour, minute] = time.split(':').map(Number);
    return `${String((hour + 1) % 24).padStart(2, '0')}:${String(minute || 0).padStart(2, '0')}`;
  }

  private timeDifferenceMinutes(start?: string | null, end?: string | null) {
    if (!start || !end) return 0;
    const [sh, sm] = start.slice(0, 5).split(':').map(Number);
    const [eh, em] = end.slice(0, 5).split(':').map(Number);
    return Math.max(0, (eh * 60 + em) - (sh * 60 + sm));
  }

  private addMinutes(time: string, minutes: number) {
    const [h, m] = time.slice(0, 5).split(':').map(Number);
    const total = h * 60 + m + minutes;
    return String(Math.floor(total / 60) % 24).padStart(2, '0') + ':' + String(total % 60).padStart(2, '0');
  }
}
