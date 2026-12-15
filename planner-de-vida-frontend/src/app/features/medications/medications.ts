import { ChangeDetectorRef, Component, inject, OnInit } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { MatIconModule } from '@angular/material/icon';
import { ApiService, EmergencyContactSettings, Medication } from '../../core/api.service';
import { parseRecipeText, RecipeSuggestion } from './recipe-parser';
import { timeout, finalize } from 'rxjs/operators';

type NotificationType = 'browser' | 'whatsapp' | 'call' | 'whatsapp-call';

@Component({
  selector: 'app-medications',
  standalone: true,
  imports: [MatIconModule, FormsModule],
  templateUrl: './medications.html',
  styleUrl: './medications.scss'
})
export class Medications implements OnInit {
  private api = inject(ApiService);
  private cdr = inject(ChangeDetectorRef);
  private notificationTimers: number[] = [];
  items: Medication[] = [];
  loading = true;
  error = '';
  private hasLoaded = false;
  modalOpen = false;
  saving = false;
  readingRecipe = false;
  recipeText = '';
  recipeImage = '';
  ocrMessage = '';
  recipeSuggestions: RecipeSuggestion[] = [];
  recipeSuggestionIndex = -1;
  notificationPermission = typeof Notification !== 'undefined' ? Notification.permission : 'default';
  emergencyContactModalOpen = false;
  emergencyContactLoading = false;
  emergencyContactLoaded = false;
  emergencyContactSaving = false;
  emergencyContactError = '';
  emergencyContactLoadError = '';
  emergencyContact: EmergencyContactSettings = {
    contactName: '',
    phoneE164: '',
    enabled: false,
    consent: false,
    medicationLateMinutes: 30,
    urgentReminderMinutes: 60,
    timeZone: '',
    whatsappConfigured: false
  };

  form: Medication = {
    id: 0, name: '', time: '08:00', dosage: '', quantity: '1 comprimido',
    frequency: '1 vez ao dia', startDate: '', endDate: '',
    notes: '', notificationType: 'browser', active: true
  };

  ngOnInit(): void {
    this.form.startDate = this.api.isoToday();
    this.load();
    this.loadEmergencyContactSettings();
    void this.requestNotificationPermission();
  }

  private browserTimeZone(): string {
    return Intl.DateTimeFormat().resolvedOptions().timeZone || 'America/Sao_Paulo';
  }

  private loadEmergencyContactSettings() {
    this.emergencyContactLoading = true;
    this.emergencyContactLoadError = '';
    this.api.emergencyContactSettings().subscribe({
      next: settings => {
        this.emergencyContact = {
          ...settings,
          timeZone: settings.timeZone || this.browserTimeZone()
        };
        this.emergencyContactLoading = false;
        this.emergencyContactLoaded = true;
        this.cdr.detectChanges();
      },
      error: error => {
        console.error('Erro ao carregar contato de emergência:', error);
        this.emergencyContactLoading = false;
        this.emergencyContactLoadError = 'Não foi possível carregar as configurações do contato.';
        this.cdr.detectChanges();
      }
    });
  }

  retryEmergencyContactLoad() {
    this.loadEmergencyContactSettings();
  }

  openEmergencyContactSettings() {
    this.emergencyContactError = '';
    this.emergencyContactModalOpen = true;
  }

  closeEmergencyContactSettings() {
    if (this.emergencyContactSaving) return;
    this.emergencyContactModalOpen = false;
    this.emergencyContactError = '';
  }

  saveEmergencyContactSettings() {
    const phoneE164 = this.emergencyContact.phoneE164.trim().replace(/[\s()-]/g, '');
    if (this.emergencyContact.enabled &&
      (!this.emergencyContact.contactName.trim() || !phoneE164 || !this.emergencyContact.consent)) {
      this.emergencyContactError = 'Informe o contato e confirme a autorização para ativar os avisos.';
      return;
    }

    this.emergencyContactSaving = true;
    this.emergencyContactError = '';
    const payload = {
      contactName: this.emergencyContact.contactName.trim(),
      phoneE164,
      enabled: this.emergencyContact.enabled,
      consent: this.emergencyContact.consent,
      medicationLateMinutes: this.emergencyContact.medicationLateMinutes,
      urgentReminderMinutes: this.emergencyContact.urgentReminderMinutes,
      timeZone: this.emergencyContact.timeZone || this.browserTimeZone()
    };

    this.api.saveEmergencyContactSettings(payload).subscribe({
      next: settings => {
        this.emergencyContact = settings;
        this.emergencyContactLoaded = true;
        this.emergencyContactSaving = false;
        this.emergencyContactModalOpen = false;
        this.cdr.detectChanges();
      },
      error: error => {
        console.error('Erro ao salvar contato de emergência:', error);
        this.emergencyContactSaving = false;
        this.emergencyContactError = 'Não foi possível salvar. Confira o telefone no formato internacional, por exemplo +55 11 99999-9999.';
        this.cdr.detectChanges();
      }
    });
  }

  deleteEmergencyContactSettings() {
    if (!window.confirm('Remover o contato e desativar todos os avisos automáticos?')) return;
    this.emergencyContactSaving = true;
    this.api.deleteEmergencyContactSettings().subscribe({
      next: () => {
        this.emergencyContact = {
          contactName: '',
          phoneE164: '',
          enabled: false,
          consent: false,
          medicationLateMinutes: 30,
          urgentReminderMinutes: 60,
          timeZone: this.browserTimeZone(),
          whatsappConfigured: this.emergencyContact.whatsappConfigured
        };
        this.emergencyContactSaving = false;
        this.emergencyContactModalOpen = false;
        this.cdr.detectChanges();
      },
      error: error => {
        console.error('Erro ao remover contato de emergência:', error);
        this.emergencyContactSaving = false;
        this.emergencyContactError = 'Não foi possível remover o contato.';
        this.cdr.detectChanges();
      }
    });
  }

  private emptyForm(): Medication {
    return {
      id: 0, name: '', time: '08:00', dosage: '', quantity: '1 comprimido',
      frequency: '1 vez ao dia', startDate: this.api.isoToday(), endDate: '',
      notes: '', notificationType: 'browser', active: true
    };
  }

  load() {
    const initialLoad = !this.hasLoaded;
    if (initialLoad) this.loading = true;
    this.error = '';
    // A tela de medicamentos usa o endpoint próprio. Assim, um problema em
    // outra parte do dashboard não deixa esta página presa em "Carregando...".
    this.api.medications().subscribe({
      next: medications => {
        this.items = medications ?? [];
        // A lista principal já está pronta. Não espere a consulta das doses
        // tomadas para liberar a tela, evitando ficar presa em "Carregando...".
        this.hasLoaded = true;
        this.loading = false;
        this.scheduleBrowserNotifications();
        this.cdr.detectChanges();
      },
      error: error => {
        console.error('[MEDICATION] Erro ao carregar medicamentos:', error);
        this.loading = false;
        this.error = 'Não foi possível carregar seus medicamentos. Verifique se o backend está aberto.';
        this.cdr.detectChanges();
      }
    });
  }

  openNew() {
    this.form = this.emptyForm();
    this.recipeText = ''; this.recipeImage = ''; this.ocrMessage = '';
    this.clearRecipeSuggestions();
    this.modalOpen = true;
  }

  closeModal() {
    this.modalOpen = false; this.readingRecipe = false; this.saving = false;
    this.clearRecipeSuggestions();
  }

  edit(item: Medication) {
    this.form = { ...item, id: item.id, notificationType: item.notificationType ?? 'browser' };
    this.recipeText = ''; this.recipeImage = ''; this.ocrMessage = '';
    this.clearRecipeSuggestions();
    this.modalOpen = true;
  }

  async requestNotificationPermission() {
    if (typeof Notification === 'undefined') return;
    if (Notification.permission === 'default') {
      try { this.notificationPermission = await Notification.requestPermission(); }
      catch { this.notificationPermission = 'denied'; }
    }
  }

  async save() {
    if (!this.form.name.trim() || !this.form.time) return;
    this.saving = true; this.error = '';
    const payload: Partial<Medication> = {
      name: this.form.name.trim(), time: this.form.time,
      dosage: this.form.dosage?.trim(), quantity: this.form.quantity?.trim(),
      frequency: this.form.frequency?.trim(), startDate: this.form.startDate || undefined,
      endDate: this.form.endDate || undefined, notes: this.form.notes?.trim(),
      notificationType: this.form.notificationType ?? 'browser', active: true
    };
    console.log('[MEDICATION] Enviando cadastro para o backend:', payload);
    const request = this.form.id ? this.api.updateMedication(this.form.id, payload) : this.api.createMedication(payload);
    request.pipe(
      timeout(60000),
      finalize(() => {
        this.saving = false;
        this.cdr.detectChanges();
      })
    ).subscribe({
      next: saved => {
        console.log('[MEDICATION] Cadastro concluído:', saved);
        this.load();

        const nextIndex = this.recipeSuggestionIndex + 1;
        if (this.recipeSuggestions.length > 1 && nextIndex < this.recipeSuggestions.length) {
          this.recipeSuggestionIndex = nextIndex;
          this.applyRecipeSuggestion(nextIndex);
          this.error = '';
          this.ocrMessage = `Medicamento salvo. Confira o item ${nextIndex + 1} de ${this.recipeSuggestions.length} antes de continuar.`;
          this.cdr.detectChanges();
          return;
        }

        this.closeModal();
      },
      error: e => {
        console.error('[MEDICATION] Falha ao salvar:', e);
        this.error = e?.name === 'TimeoutError'
          ? 'O servidor não respondeu em 60 segundos. Verifique sua conexão e tente novamente.'
          : 'Não foi possível salvar. Veja o erro no Console e no terminal do Spring.';
      }
    });
  }

  delete(item: Medication) {
    if (!confirm('Apagar este medicamento?')) return;
    this.api.deleteMedication(item.id).subscribe({ next: () => this.load(), error: () => this.error = 'Não foi possível apagar o medicamento.' });
  }

  async onRecipeSelected(event: Event) {
    const input = event.target as HTMLInputElement;
    const file = input.files?.[0];
    if (!file) return;

    this.recipeImage = URL.createObjectURL(file);
    this.readingRecipe = true;
    this.ocrMessage = 'Preparando a leitura da receita…';
    this.error = '';
    this.clearRecipeSuggestions();

    let worker: any = null;

    try {
      // O OCR roda no navegador e pode depender do download do motor/idioma.
      // Limitamos a operação para nunca deixar a tela presa em "Lendo receita...".
      const OCR_TIMEOUT = 30000;

      const ocrPromise = (async () => {
        this.ocrMessage = 'Lendo a receita… isso pode levar alguns segundos.';

        const tesseract = await import('tesseract.js');
        worker = await tesseract.default.createWorker('por');

        const result = await worker.recognize(file);
        return result.data.text.trim();
      })();

      const timeoutPromise = new Promise<string>((_, reject) => {
        window.setTimeout(
          () => reject(new Error('OCR_TIMEOUT')),
          OCR_TIMEOUT
        );
      });

      this.recipeText = await Promise.race([
        ocrPromise,
        timeoutPromise
      ]);

      this.recipeSuggestions = parseRecipeText(this.recipeText);
      if (this.recipeSuggestions.length > 0) {
        this.recipeSuggestionIndex = 0;
        this.applyRecipeSuggestion(0);
        this.ocrMessage = this.recipeSuggestions.length === 1
          ? 'Confira os dados abaixo. A leitura é uma sugestão e precisa ser confirmada por você.'
          : `Encontrei ${this.recipeSuggestions.length} itens. Confira cada um e salve-os um por vez.`;
      } else {
        this.ocrMessage = 'Não encontrei medicamentos identificáveis. Você pode preencher os campos manualmente.';
      }
    } catch (e) {
      console.error('[MEDICATION][OCR] Falha ao ler receita:', e);

      this.recipeText = '';

      this.ocrMessage =
        e instanceof Error && e.message === 'OCR_TIMEOUT'
          ? 'A leitura demorou demais. Você pode preencher os dados manualmente ou tentar uma foto mais nítida.'
          : 'Não consegui ler essa foto. Você pode preencher os dados manualmente.';
    } finally {
      if (worker) {
        try {
          await worker.terminate();
        } catch (terminateError) {
          console.warn('[MEDICATION][OCR] Não foi possível encerrar o OCR:', terminateError);
        }
      }

      this.readingRecipe = false;
      this.cdr.detectChanges();
    }
  }

  private clearRecipeSuggestions() {
    this.recipeSuggestions = [];
    this.recipeSuggestionIndex = -1;
  }

  private applyRecipeSuggestion(index: number) {
    const suggestion = this.recipeSuggestions[index];
    this.form = {
      ...this.emptyForm(),
      name: suggestion.name,
      dosage: suggestion.dosage,
      quantity: suggestion.quantity,
      frequency: suggestion.frequency,
      time: suggestion.time,
      notes: suggestion.instructions
    };
  }

  private scheduleBrowserNotifications() {
    if (typeof window === 'undefined' || typeof Notification === 'undefined') return;
    this.notificationTimers.forEach(timer => window.clearTimeout(timer));
    this.notificationTimers = [];
    if (Notification.permission !== 'granted') return;

    const now = new Date();
    for (const item of this.items) {
      if (!item.active || (item.notificationType && item.notificationType !== 'browser')) continue;
      const [hours, minutes] = String(item.time || '').slice(0, 5).split(':').map(Number);
      if (!Number.isFinite(hours) || !Number.isFinite(minutes)) continue;

      const dose = new Date(now);
      dose.setHours(hours, minutes, 0, 0);
      if (dose.getTime() <= now.getTime()) dose.setDate(dose.getDate() + 1);

      const delay = dose.getTime() - now.getTime();
      const timer = window.setTimeout(() => {
        try {
          new Notification('💊 Hora do medicamento', {
            body: item.quantity ? `${item.name} — ${item.quantity}${item.dosage ? ' (' + item.dosage + ')' : ''}` : item.name,
            tag: 'medication-' + item.id,
            requireInteraction: true
          });
        } catch {}
        this.scheduleBrowserNotifications();
      }, delay);
      this.notificationTimers.push(timer);
    }
  }

  formatTime(value: string) { return value?.slice(0, 5) || '--:--'; }
  trackById(_: number, item: Medication) { return item.id; }
}