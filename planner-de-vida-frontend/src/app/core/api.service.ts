import { Injectable, inject } from '@angular/core';
import { HttpClient } from '@angular/common/http';
import { Observable, tap, timeout, shareReplay, catchError, throwError, map } from 'rxjs';

export interface Dashboard {
  date: string;
  user: { name: string };
  events: PlannerEvent[];
  priorities: Priority[];
  dailyGoals: DailyGoal[];
  habits: HabitDay[];
  medications: MedicationDay[];
  metrics: MetricEntry[];
  reminders: Reminder[];
}
export interface PlannerEvent { id:number; title:string; description?:string; eventDate:string; startTime?:string | null; endTime?:string | null; icon?:string; urgency?:'good'|'attention'|'no-delay'; completed:boolean; }
export interface RecurringMagnetTemplate {
  id: number;
  title: string;
  description: string;
  icon: string;
  urgency: 'good' | 'attention' | 'no-delay';
  startTime: string | null;
  endTime: string | null;
}
export interface Priority { id:number; title:string; priorityDate:string; completed:boolean; }
export interface DailyGoal { id:number; title:string; goalDate:string; completed:boolean; }
export interface Habit { id:number; name:string; description?:string; active:boolean; }
export interface HabitDay extends Habit { completed:boolean; }
export interface HabitCompletion { id:number; habit:Habit; completionDate:string; }
export interface Medication { id:number; name:string; time:string; dosage?:string; quantity?:string; frequency?:string; startDate?:string; endDate?:string; notes?:string; notificationType?:'browser'|'whatsapp'|'call'|'whatsapp-call'; active:boolean; }
export interface MedicationDay extends Medication { taken:boolean; }
export interface EmergencyContactSettings {
  contactName: string;
  phoneE164: string;
  enabled: boolean;
  consent: boolean;
  medicationLateMinutes: number;
  urgentReminderMinutes: number;
  timeZone: string;
  whatsappConfigured: boolean;
}
export interface Note { id:number; title:string; content:string; createdAt:string; updatedAt:string; }
export interface NoteAudioInfo { id: number; contentType: string; sizeBytes: number; }
export interface MetricEntry { id:number; type:string; minutes:number; entryDate:string; }
export interface Reminder { id:number; title:string; reminderDate?:string; reminderTime?:string; completed:boolean; }
export type MoodType = 'happy' | 'sad' | 'apathetic' | 'anxious' | 'angry' | 'fatigued';
export interface MoodEntry { id: number; mood: MoodType; recordedAt: string; }

@Injectable({providedIn:'root'})
export class ApiService {
  private http = inject(HttpClient);
  private base = this.resolveBaseUrl();
  private medicationsCache$?: Observable<Medication[]>;
  private notesCache$?: Observable<Note[]>;

  private resolveBaseUrl(): string {
    if (typeof window === 'undefined') return 'http://localhost:8080/api';
    const host = window.location.hostname;
    return host === 'localhost' || host === '127.0.0.1'
        ? 'http://localhost:8080/api'
        : 'https://rememberplanner.onrender.com/api';
  }

  login(email: string, password: string, rememberMe = true) {
    return this.http.post<{
      authenticated: boolean;
      token?: string;
      user?: { id: number; name: string; email: string };
      message?: string;
      verificationRequired?: boolean;
      verificationToken?: string;
      email?: string;
      retryAfterSeconds?: number;
    }>(`${this.base}/auth/login`, { email, password, rememberMe }).pipe(
      catchError(error => {
        if (error?.status === 401) {
          return new Observable<{
            authenticated: boolean;
            token?: string;
            user?: { id: number; name: string; email: string };
            message?: string;
      verificationRequired?: boolean;
      verificationToken?: string;
      email?: string;
      retryAfterSeconds?: number;
          }>(subscriber => {
            subscriber.next({
              authenticated: false,
              message: error?.error?.message || 'INVALID_PASSWORD'
            });
            subscriber.complete();
          });
        }
        return throwError(() => error);
      })
    );
  }

  register(name: string, email: string, password: string) {
    return this.http.post<{
      authenticated: boolean;
      token?: string;
      user?: { id: number; name: string; email: string };
      message?: string;
      verificationRequired?: boolean;
      verificationToken?: string;
      email?: string;
      retryAfterSeconds?: number;
    }>(`${this.base}/auth/register`, { name, email, password });
  }

  googleConfig() {
    const cacheBust = Date.now();
    return this.http.get<{ clientId: string }>(`${this.base}/auth/google/config?_=${cacheBust}`);
  }

  googleLogin(credential: string, rememberMe = true) {
    return this.http.post<{
      authenticated: boolean;
      token?: string;
      user?: { id: number; name: string; email: string };
      message?: string;
      verificationRequired?: boolean;
      verificationToken?: string;
      email?: string;
      retryAfterSeconds?: number;
    }>(`${this.base}/auth/google`, { credential, rememberMe });
  }

  verifyEmail(token: string, code: string, rememberMe = true) {
    return this.http.post<{
      authenticated: boolean;
      token?: string;
      user?: { id: number; name: string; email: string };
      message?: string;
    }>(`${this.base}/auth/email/verify`, { token, code, rememberMe });
  }

  resendEmailVerification(token: string) {
    return this.http.post<{
      authenticated: boolean;
      verificationRequired?: boolean;
      verificationToken?: string;
      email?: string;
      retryAfterSeconds?: number;
      message?: string;
    }>(`${this.base}/auth/email/resend`, { token });
  }

  logout() {
    return this.http.post<void>(`${this.base}/auth/logout`, {});
  }

  today(date = this.isoToday()): Observable<Dashboard> {
    return this.http.get<Dashboard>(`${this.base}/dashboard/today`, { params: { date }});
  }
  events(date:string){ return this.http.get<PlannerEvent[]>(`${this.base}/events/day`,{params:{date}}); }
  eventRange(start:string,end:string){ return this.http.get<PlannerEvent[]>(`${this.base}/events/range`,{params:{start,end}}); }
  createEvent(v:Partial<PlannerEvent>){
    return this.http.post<PlannerEvent>(`${this.base}/events`,v).pipe(tap(() => this.notifyEventsChanged()));
  }
  recurringMagnets() {
    return this.http.get<RecurringMagnetTemplate[]>(`${this.base}/recurring-magnets`);
  }
  createRecurringMagnet(v:Omit<RecurringMagnetTemplate, 'id'>) {
    return this.http.post<RecurringMagnetTemplate>(`${this.base}/recurring-magnets`,v).pipe(
      tap(() => this.notifyRecurringMagnetsChanged())
    );
  }
  updateEvent(id:number,v:Partial<PlannerEvent>){
    return this.http.put<PlannerEvent>(`${this.base}/events/${id}`,v).pipe(tap(() => this.notifyEventsChanged()));
  }
  deleteEvent(id:number){
    return this.http.delete<void>(`${this.base}/events/${id}`).pipe(tap(() => this.notifyEventsChanged()));
  }

  private notifyEventsChanged() {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('planner-events-changed'));
    }
  }

  private notifyRecurringMagnetsChanged() {
    if (typeof window !== 'undefined') {
      window.dispatchEvent(new CustomEvent('planner-recurring-magnets-changed'));
    }
  }

  priorities(date=this.isoToday()){return this.http.get<Priority[]>(`${this.base}/priorities`,{params:{date}});}
  createPriority(v:Partial<Priority>){return this.http.post<Priority>(`${this.base}/priorities`,v);}
  updatePriority(id:number,v:Partial<Priority>){return this.http.put<Priority>(`${this.base}/priorities/${id}`,v);}
  deletePriority(id:number){return this.http.delete<void>(`${this.base}/priorities/${id}`);}

  dailyGoals(date=this.isoToday()){return this.http.get<DailyGoal[]>(`${this.base}/daily-goals`,{params:{date}});}
  createDailyGoal(v:Partial<DailyGoal>){return this.http.post<DailyGoal>(`${this.base}/daily-goals`,v);}
  updateDailyGoal(id:number,v:Partial<DailyGoal>){return this.http.put<DailyGoal>(`${this.base}/daily-goals/${id}`,v);}

  habits(){
    return this.http.get<Habit[]>(`${this.base}/habits`, {
      cache: 'no-store',
      timeout: 5000
    });
  }
  createHabit(v:Partial<Habit>){return this.http.post<Habit>(`${this.base}/habits`,v);}
  updateHabit(id:number,v:Partial<Habit>){return this.http.put<Habit>(`${this.base}/habits/${id}`,v);}
  deleteHabit(id:number){return this.http.delete<void>(`${this.base}/habits/${id}`);}
  habitCompletions(date:string){
    return this.http.get<HabitCompletion[]>(`${this.base}/habits/completions`,{
      params:{date},
      cache:'no-store',
      timeout:8000
    });
  }
  habitCompletionsMonth(start:string,end:string){
    return this.http.get<HabitCompletion[]>(`${this.base}/habits/completions/month`,{
      params:{start,end},
      cache:'no-store',
      timeout:8000
    });
  }
  toggleHabit(id:number,date=this.isoToday()){return this.http.post(`${this.base}/habits/${id}/completion`,null,{params:{date}});}

  moodEntries() {
    return this.http.get<MoodEntry[]>(`${this.base}/moods`, { cache: 'no-store', timeout: 10000 });
  }
  createMoodEntry(entry: { mood: MoodType; clientId: string; recordedAt?: string }) {
    return this.http.post<MoodEntry>(`${this.base}/moods`, entry).pipe(timeout(10000));
  }
  updateMoodEntry(id: number, mood: MoodType) {
    return this.http.put<MoodEntry>(`${this.base}/moods/${id}`, { mood }).pipe(timeout(10000));
  }

  medications(): Observable<Medication[]> {
    if (!this.medicationsCache$) {
      this.medicationsCache$ = this.http.get<Medication[]>(`${this.base}/medications`).pipe(
        timeout(60000),
        catchError(error => {
          this.medicationsCache$ = undefined;
          return throwError(() => error);
        }),
        shareReplay({ bufferSize: 1, refCount: true })
      );
    }
    return this.medicationsCache$;
  }
  private clearMedicationsCache() { this.medicationsCache$ = undefined; }
  createMedication(v:Partial<Medication>){return this.http.post<Medication>(`${this.base}/medications`,v).pipe(timeout(60000), tap(() => this.clearMedicationsCache()));}
  updateMedication(id:number,v:Partial<Medication>){return this.http.put<Medication>(`${this.base}/medications/${id}`,v).pipe(timeout(60000), tap(() => this.clearMedicationsCache()));}
  deleteMedication(id:number){return this.http.delete<void>(`${this.base}/medications/${id}`).pipe(tap(() => this.clearMedicationsCache()));}
  medicationTaken(date=this.isoToday()): Observable<number[]> {
    return this.http.get<{ medication: { id: number } }[]>(`${this.base}/medications/taken`, { params: { date } }).pipe(
      timeout(10000),
      map(items => (items ?? []).map(item => item.medication?.id).filter((id): id is number => Number.isFinite(id)))
    );
  }
  toggleMedication(id:number,date=this.isoToday()){return this.http.post(`${this.base}/medications/${id}/taken`,null,{params:{date}});}

  emergencyContactSettings(): Observable<EmergencyContactSettings> {
    return this.http.get<EmergencyContactSettings>(`${this.base}/emergency-contact`).pipe(timeout(10000));
  }
  saveEmergencyContactSettings(settings: Omit<EmergencyContactSettings, 'whatsappConfigured'>): Observable<EmergencyContactSettings> {
    return this.http.put<EmergencyContactSettings>(`${this.base}/emergency-contact`, settings).pipe(timeout(10000));
  }
  deleteEmergencyContactSettings(): Observable<void> {
    return this.http.delete<void>(`${this.base}/emergency-contact`).pipe(timeout(10000));
  }

  notes(): Observable<Note[]> {
    if (!this.notesCache$) {
      this.notesCache$ = this.http.get<Note[]>(`${this.base}/notes`).pipe(
        timeout(10000),
        catchError(error => {
          this.notesCache$ = undefined;
          return throwError(() => error);
        }),
        shareReplay({ bufferSize: 1, refCount: true })
      );
    }
    return this.notesCache$;
  }
  private clearNotesCache() { this.notesCache$ = undefined; }
  createNote(v:Partial<Note>){return this.http.post<Note>(`${this.base}/notes`,v).pipe(tap(() => this.clearNotesCache()));}
  updateNote(id:number,v:Partial<Note>){return this.http.put<Note>(`${this.base}/notes/${id}`,v).pipe(tap(() => this.clearNotesCache()));}
  deleteNote(id:number){return this.http.delete<void>(`${this.base}/notes/${id}`).pipe(tap(() => this.clearNotesCache()));}
  noteAudios(id: number): Observable<NoteAudioInfo[]> {
    return this.http.get<NoteAudioInfo[]>(`${this.base}/notes/${id}/audios`).pipe(timeout(60000));
  }
  noteAudio(id: number, audioId: number): Observable<Blob> {
    return this.http.get(`${this.base}/notes/${id}/audios/${audioId}`, { responseType: 'blob' }).pipe(timeout(60000));
  }
  saveNoteAudio(id: number, audio: Blob): Observable<NoteAudioInfo> {
    const form = new FormData();
    const extension = audio.type.includes('mp4') ? 'm4a' : audio.type.includes('ogg') ? 'ogg' : 'webm';
    form.append('file', audio, `nota.${extension}`);
    return this.http.post<NoteAudioInfo>(`${this.base}/notes/${id}/audios`, form).pipe(timeout(60000));
  }
  deleteNoteAudio(id: number, audioId: number): Observable<void> {
    return this.http.delete<void>(`${this.base}/notes/${id}/audios/${audioId}`).pipe(timeout(60000));
  }
  metrics(date=this.isoToday()){return this.http.get<MetricEntry[]>(`${this.base}/metrics`,{params:{date}});}
  createMetric(v:Partial<MetricEntry>){return this.http.post<MetricEntry>(`${this.base}/metrics`,v);}

  reminders(){return this.http.get<Reminder[]>(`${this.base}/reminders`);}
  createReminder(v:Partial<Reminder>){return this.http.post<Reminder>(`${this.base}/reminders`,v);}
  updateReminder(id:number,v:Partial<Reminder>){return this.http.put<Reminder>(`${this.base}/reminders/${id}`,v);}

  search(q:string){return this.http.get<{type:string,title:string,route:string}[]>(`${this.base}/search`,{params:{q}});}
  isoToday(){ const d=new Date(); return this.localIsoDate(d); }
  localIsoDate(d:Date){ const y=d.getFullYear(); const m=String(d.getMonth()+1).padStart(2,'0'); const day=String(d.getDate()).padStart(2,'0'); return `${y}-${m}-${day}`; }
}
