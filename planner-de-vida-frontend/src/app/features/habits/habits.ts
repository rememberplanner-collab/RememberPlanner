import { ChangeDetectorRef, Component, ElementRef, ViewChild, inject } from '@angular/core';
import { MatIconModule } from '@angular/material/icon';
import { FormsModule } from '@angular/forms';
import { ApiService, HabitDay } from '../../core/api.service';

interface MonthDay {
  day: number;
  date: string;
  isToday: boolean;
}

@Component({
  selector: 'app-habits',
  standalone: true,
  imports: [MatIconModule, FormsModule],
  templateUrl: './habits.html',
  styleUrl: './habits.scss'
})
export class Habits {
  private readonly api = inject(ApiService);
  private readonly cdr = inject(ChangeDetectorRef);

  items: HabitDay[] = [];
  loading = true;
  error = '';
  private hasLoaded = false;
  monthDays: MonthDay[] = [];
  todayDate = '';
  completionMap: Record<number, string[]> = {};
  confirmDeleteHabit: HabitDay | null = null;
  showHabitForm = false;
  newHabitName = '';
  savingHabit = false;

  @ViewChild('boardScroll') private boardScroll?: ElementRef<HTMLDivElement>;

  constructor() {
    this.buildMonth();
    this.load();
  }

  private buildMonth() {
    const today = new Date();
    this.todayDate = this.api.localIsoDate(today);
    const year = today.getFullYear();
    const month = today.getMonth();
    const totalDays = new Date(year, month + 1, 0).getDate();

    this.monthDays = Array.from({ length: totalDays }, (_, index) => {
      const date = this.api.localIsoDate(new Date(year, month, index + 1));
      return { day: index + 1, date, isToday: date === this.todayDate };
    });
  }

  load() {
    const initialLoad = !this.hasLoaded;
    if (initialLoad) this.loading = true;
    this.error = '';

    this.api.habits().subscribe({
      next: habits => {
        this.items = habits
          .filter(habit => habit.active !== false)
          .map(habit => ({ ...habit, completed: false }));

        this.hasLoaded = true;
        this.loading = false;
        this.cdr.detectChanges();
        this.loadMonthCompletions(initialLoad);
      },
      error: error => {
        console.error('Erro ao carregar hábitos:', error);
        this.loading = false;
        this.error = 'Não foi possível carregar os hábitos. Verifique se o Spring Boot está rodando.';
        this.cdr.detectChanges();
      }
    });
  }

  private loadMonthCompletions(focusToday = false) {
    const start = this.monthDays[0]?.date;
    const end = this.monthDays[this.monthDays.length - 1]?.date;

    if (!start || !end) {
      if (focusToday) this.focusToday();
      return;
    }

    this.api.habitCompletionsMonth(start, end).subscribe({
      next: completions => {
        const map: Record<number, string[]> = {};

        for (const completion of completions) {
          const habitId = completion.habit?.id;
          if (!habitId) continue;
          (map[habitId] ??= []).push(completion.completionDate);
        }

        this.completionMap = map;
        this.syncTodayStatus();
        this.cdr.detectChanges();
        if (focusToday) this.focusToday();
      },
      error: error => {
        console.error('Erro ao carregar conclusões:', error);
        if (focusToday) this.focusToday();
      }
    });
  }

  private focusToday() {
    if (typeof window === 'undefined') return;

    window.setTimeout(() => {
      const container = this.boardScroll?.nativeElement;
      if (!container) return;

      // Ao abrir a página, centraliza automaticamente o dia de hoje.
      const today = container.querySelector<HTMLElement>('.habit-date.today');

      if (!today) {
        container.scrollTo({ left: 0, behavior: 'auto' });
        return;
      }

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

  isCompleted(habitId: number, date: string) {
    return this.completionMap[habitId]?.includes(date) ?? false;
  }

  isFutureDate(date: string) {
    return date > this.todayDate;
  }

  toggleDay(habit: HabitDay, date: string) {
    if (this.isFutureDate(date)) {
      return;
    }

    const wasCompleted = this.isCompleted(habit.id, date);
    const current = this.completionMap[habit.id] ?? [];

    this.completionMap = {
      ...this.completionMap,
      [habit.id]: wasCompleted
        ? current.filter(item => item !== date)
        : [...current, date]
    };
    this.syncTodayStatus();

    this.api.toggleHabit(habit.id, date).subscribe({
      error: error => {
        console.error('Erro ao atualizar hábito:', error);
        const rollback = this.completionMap[habit.id] ?? [];

        this.completionMap = {
          ...this.completionMap,
          [habit.id]: wasCompleted
            ? [...rollback, date]
            : rollback.filter(item => item !== date)
        };

        this.syncTodayStatus();
        this.error = 'Não foi possível atualizar este dia.';
      }
    });
  }

  private syncTodayStatus() {
    this.items = this.items.map(habit => ({
      ...habit,
      completed: this.isCompleted(habit.id, this.todayDate)
    }));
  }

  add() {
    this.newHabitName = '';
    this.showHabitForm = true;
  }

  closeHabitForm() {
    if (this.savingHabit) return;
    this.showHabitForm = false;
    this.newHabitName = '';
  }

  saveHabit() {
    const name = this.newHabitName.trim();
    if (!name || this.savingHabit) return;

    this.savingHabit = true;
    this.api.createHabit({ name, active: true }).subscribe({
      next: () => {
        this.savingHabit = false;
        this.showHabitForm = false;
        this.newHabitName = '';
        this.load();
      },
      error: error => {
        console.error('Erro ao criar hábito:', error);
        this.savingHabit = false;
        this.error = 'Não foi possível criar o hábito.';
      }
    });
  }

  deleteHabit(habit: HabitDay) {
    this.confirmDeleteHabit = habit;
  }

  cancelDeleteHabit() {
    this.confirmDeleteHabit = null;
  }

  confirmDeleteHabitItem() {
    const habit = this.confirmDeleteHabit;
    if (!habit) return;

    this.api.deleteHabit(habit.id).subscribe({
      next: () => {
        this.confirmDeleteHabit = null;
        /* Recarrega do backend para impedir qualquer "hábito fantasma" na grade. */
        this.load();
      },
      error: error => {
        console.error('Erro ao excluir hábito:', error);
        this.confirmDeleteHabit = null;
        this.error = 'Não foi possível excluir o hábito.';
      }
    });
  }

  habitColor(index: number) {
    const colors = ['#d8a7d8', '#a7a7dc', '#d6b63f', '#58b96f', '#e58c68', '#7e72c9', '#d28bb0', '#a889cf'];
    return colors[index % colors.length];
  }

  toggle(habit: HabitDay) {
    this.toggleDay(habit, this.todayDate);
  }

  completedToday() {
    return this.items.filter(habit => habit.completed).length;
  }
}
