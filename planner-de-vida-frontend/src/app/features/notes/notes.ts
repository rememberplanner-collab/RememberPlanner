import { ChangeDetectorRef, Component, inject, NgZone } from '@angular/core';
import { FormsModule } from '@angular/forms';
import { concatMap, forkJoin, from, tap, toArray } from 'rxjs';
import { ApiService, Note } from '../../core/api.service';

interface NoteFolder { id: string; name: string; fixed: boolean; }
interface NoteAudioDraft {
  key: string;
  id: number | null;
  blob: Blob;
  previewUrl: string;
  storedOnServer: boolean;
}

@Component({ selector: 'app-notes', standalone: true, imports: [FormsModule], templateUrl: './notes.html', styleUrl: './notes.scss' })
export class Notes {
  api = inject(ApiService);
  private zone = inject(NgZone);
  private changeDetector = inject(ChangeDetectorRef);
  items: Note[] = [];
  folders: NoteFolder[] = [];
  selectedFolderId: string | null = null;
  modal: 'folder' | 'note' | null = null;
  editingNote: Note | null = null;
  confirmDeleteNote: Note | null = null;
  modalTitle = '';
  modalContent = '';
  confirmDeleteFolder: NoteFolder | null = null;
  isAudioRecording = false;
  isStartingAudioRecording = false;
  isAudioLoading = false;
  isSavingNote = false;
  audioError = '';
  saveError = '';
  audioItems: NoteAudioDraft[] = [];
  audioDurationSeconds = 0;
  private mediaRecorder: MediaRecorder | null = null;
  private recordingStream: MediaStream | null = null;
  private audioChunks: Blob[] = [];
  private pendingAudioDeletes = new Set<number>();
  private audioDraftSequence = 0;
  private discardAudioRecording = false;
  private audioRecordingStartedAt = 0;
  private audioTimer: number | null = null;
  private audioLoadRequestId = 0;
  private audioStartRequestId = 0;
  private readonly foldersKey = 'remember-note-folders';
  private readonly noteFoldersKey = 'remember-note-folder-map';

  constructor() {
    this.loadFolders();
    this.load();
  }
  get audioDurationLabel(): string {
    const minutes = Math.floor(this.audioDurationSeconds / 60).toString().padStart(2, '0');
    const seconds = (this.audioDurationSeconds % 60).toString().padStart(2, '0');
    return `${minutes}:${seconds}`;
  }
  get audioStatusLabel(): string {
    return 'Áudio salvo na sua conta';
  }
  get selectedFolder(): NoteFolder | null { return this.folders.find(folder => folder.id === this.selectedFolderId) ?? null; }
  get folderNotes(): Note[] { if (!this.selectedFolderId) return []; return this.items.filter(note => this.folderIdFor(note.id) === this.selectedFolderId); }
  get uncategorizedCount(): number { return this.items.filter(note => !this.folderIdFor(note.id)).length; }
  load() { this.api.notes().subscribe({ next: notes => this.items = notes ?? [] }); }

  loadFolders() {
    if (typeof window === 'undefined') return;
    const fixedFolders: NoteFolder[] = [
      { id: 'diario', name: 'Diário', fixed: true },
      { id: 'compras', name: 'Compras', fixed: true },
      { id: 'medico', name: 'Médico', fixed: true }
    ];
    try {
      const saved = JSON.parse(window.localStorage.getItem(this.foldersKey) ?? '[]');
      const custom = Array.isArray(saved) ? saved.filter((folder: Partial<NoteFolder>) => folder?.id && folder?.name && !['diario','compras','medico','geral'].includes(String(folder.id))).map((folder: Partial<NoteFolder>) => ({ id: String(folder.id), name: String(folder.name), fixed: false })) : [];
      this.folders = [...fixedFolders, ...custom];
    } catch { this.folders = fixedFolders; }
    this.saveFolders();
    if (!this.selectedFolderId || !this.folders.some(folder => folder.id === this.selectedFolderId)) this.selectedFolderId = null;
  }
  saveFolders() { if (typeof window !== 'undefined') window.localStorage.setItem(this.foldersKey, JSON.stringify(this.folders.filter(folder => !folder.fixed))); }
  private noteFolderMap(): Record<string, string> {
    if (typeof window === 'undefined') return {};
    try { const saved = JSON.parse(window.localStorage.getItem(this.noteFoldersKey) ?? '{}'); return saved && typeof saved === 'object' ? saved : {}; } catch { return {}; }
  }
  private saveNoteFolderMap(map: Record<string, string>) { if (typeof window !== 'undefined') window.localStorage.setItem(this.noteFoldersKey, JSON.stringify(map)); }
  folderIdFor(noteId: number): string | null { return this.noteFolderMap()[String(noteId)] ?? null; }
  folderCount(folderId: string): number { return this.items.filter(note => this.folderIdFor(note.id) === folderId).length; }
  selectFolder(folderId: string) { this.selectedFolderId = folderId; }
  backToFolders() { this.selectedFolderId = null; }
  addFolder() { this.modal = 'folder'; this.modalTitle = ''; this.modalContent = ''; }
  deleteFolder(folder: NoteFolder, event: Event) {
    event.stopPropagation();
    if (folder.fixed) return;
    this.confirmDeleteFolder = folder;
  }

  cancelDeleteFolder() {
    this.confirmDeleteFolder = null;
  }

  confirmDelete() {
    const folder = this.confirmDeleteFolder;
    if (!folder || folder.fixed) return;

    const map = this.noteFolderMap();
    for (const note of this.items) {
      if (map[String(note.id)] === folder.id) delete map[String(note.id)];
    }

    this.saveNoteFolderMap(map);
    this.folders = this.folders.filter(item => item.id !== folder.id);
    this.saveFolders();

    if (this.selectedFolderId === folder.id) this.selectedFolderId = null;
    this.confirmDeleteFolder = null;
  }
  add() {
    if (!this.selectedFolderId) return;
    this.resetAudioDraft();
    this.editingNote = null;
    this.modal = 'note';
    this.modalTitle = '';
    this.modalContent = '';
  }

  openNote(note: Note) {
    this.resetAudioDraft();
    this.editingNote = note;
    this.modal = 'note';
    this.modalTitle = note.title ?? '';
    this.modalContent = note.content ?? '';
    this.loadNoteAudio(note.id);
  }

  private loadNoteAudio(noteId: number) {
    const requestId = ++this.audioLoadRequestId;
    this.isAudioLoading = true;
    this.api.noteAudios(noteId).subscribe({
      next: audios => {
        if (requestId !== this.audioLoadRequestId) return;
        if (!audios.length) {
          this.isAudioLoading = false;
          this.changeDetector.detectChanges();
          return;
        }
        forkJoin(audios.map(audio => this.api.noteAudio(noteId, audio.id))).subscribe({
          next: blobs => {
            if (requestId !== this.audioLoadRequestId) return;
            this.audioItems = audios.map((audio, index) =>
              this.createAudioDraft(blobs[index], audio.id, true)
            );
            this.isAudioLoading = false;
            this.changeDetector.detectChanges();
          },
          error: error => {
            if (requestId !== this.audioLoadRequestId) return;
            this.isAudioLoading = false;
            this.audioError = 'Não foi possível carregar os áudios desta nota.';
            console.error('Erro ao carregar áudios da nota:', error);
            this.changeDetector.detectChanges();
          }
        });
      },
      error: error => {
        if (requestId !== this.audioLoadRequestId) return;
        this.isAudioLoading = false;
        this.audioError = 'Não foi possível carregar os áudios desta nota.';
        console.error('Erro ao carregar áudios da nota:', error);
        this.changeDetector.detectChanges();
      }
    });
  }

  async toggleAudioRecording() {
    if (this.isAudioRecording) {
      this.stopAudioRecording();
      return;
    }
    if (this.isStartingAudioRecording || this.isSavingNote) return;
    if (!navigator.mediaDevices?.getUserMedia || typeof MediaRecorder === 'undefined') {
      this.audioError = 'A gravação de áudio não está disponível neste navegador.';
      return;
    }

    this.audioError = '';
    this.isStartingAudioRecording = true;
    const requestId = ++this.audioStartRequestId;
    let stream: MediaStream | null = null;
    try {
      stream = await navigator.mediaDevices.getUserMedia({ audio: true });
      if (requestId !== this.audioStartRequestId || this.modal !== 'note') {
        stream.getTracks().forEach(track => track.stop());
        return;
      }
      const mimeType = ['audio/webm;codecs=opus', 'audio/ogg;codecs=opus', 'audio/mp4']
        .find(type => MediaRecorder.isTypeSupported(type));
      const recorder = new MediaRecorder(stream, mimeType ? { mimeType } : undefined);
      this.recordingStream = stream;
      this.mediaRecorder = recorder;
      this.audioChunks = [];
      this.discardAudioRecording = false;
      this.audioRecordingStartedAt = Date.now();
      this.audioDurationSeconds = 0;
      recorder.ondataavailable = event => {
        if (event.data.size > 0) this.audioChunks.push(event.data);
      };
      recorder.onstop = () => this.zone.run(() => this.finishAudioRecording(recorder, stream!));
      recorder.onerror = () => this.zone.run(() => {
        this.audioError = 'Ocorreu um erro durante a gravação. Tente novamente.';
        this.stopAudioRecording(true);
      });
      recorder.start(1000);
      this.isStartingAudioRecording = false;
      this.isAudioRecording = true;
      this.audioTimer = window.setInterval(() => this.zone.run(() => {
        this.audioDurationSeconds = Math.floor((Date.now() - this.audioRecordingStartedAt) / 1000);
        this.changeDetector.detectChanges();
      }), 1000);
      this.changeDetector.detectChanges();
    } catch (error) {
      stream?.getTracks().forEach(track => track.stop());
      if (requestId !== this.audioStartRequestId) return;
      this.isStartingAudioRecording = false;
      this.mediaRecorder = null;
      this.recordingStream = null;
      this.audioChunks = [];
      this.audioError = error instanceof DOMException && ['NotAllowedError', 'PermissionDeniedError'].includes(error.name)
        ? 'Permita o acesso ao microfone para gravar o áudio.'
        : 'Não foi possível iniciar a gravação. Verifique o microfone e tente novamente.';
      this.changeDetector.detectChanges();
    }
  }

  private finishAudioRecording(recorder: MediaRecorder, stream: MediaStream) {
    stream.getTracks().forEach(track => track.stop());
    if (this.mediaRecorder !== recorder) return;

    this.recordingStream = null;
    this.clearAudioTimer();
    this.mediaRecorder = null;
    this.isAudioRecording = false;
    if (this.discardAudioRecording) {
      this.discardAudioRecording = false;
      this.audioChunks = [];
      this.changeDetector.detectChanges();
      return;
    }

    this.audioDurationSeconds = Math.floor((Date.now() - this.audioRecordingStartedAt) / 1000);
    const audio = new Blob(this.audioChunks, { type: recorder.mimeType || 'audio/webm' });
    this.audioChunks = [];
    if (!audio.size) {
      this.audioError = 'A gravação ficou vazia. Tente novamente.';
    } else if (audio.size > 8 * 1024 * 1024) {
      this.audioError = 'O áudio excede o limite de 8 MB. Grave uma mensagem mais curta.';
    } else {
      this.audioItems = [...this.audioItems, this.createAudioDraft(audio, null, false)];
      this.audioError = '';
    }
    this.changeDetector.detectChanges();
  }

  private stopAudioRecording(discard = false) {
    const recorder = this.mediaRecorder;
    if (!recorder) return;
    this.discardAudioRecording = discard;
    if (recorder.state !== 'inactive') recorder.stop();
  }

  private clearAudioTimer() {
    if (this.audioTimer === null) return;
    window.clearInterval(this.audioTimer);
    this.audioTimer = null;
  }

  private createAudioDraft(audio: Blob, id: number | null, storedOnServer: boolean): NoteAudioDraft {
    return {
      key: `audio-${id ?? 'draft'}-${++this.audioDraftSequence}`,
      id,
      blob: audio,
      previewUrl: URL.createObjectURL(audio),
      storedOnServer
    };
  }

  removeAudio(audio: NoteAudioDraft) {
    if (audio.id !== null && audio.storedOnServer) this.pendingAudioDeletes.add(audio.id);
    URL.revokeObjectURL(audio.previewUrl);
    this.audioItems = this.audioItems.filter(item => item.key !== audio.key);
    this.audioError = '';
  }

  private resetAudioDraft() {
    this.audioLoadRequestId++;
    this.audioStartRequestId++;
    this.stopAudioRecording(true);
    this.mediaRecorder = null;
    this.recordingStream?.getTracks().forEach(track => track.stop());
    this.recordingStream = null;
    this.clearAudioTimer();
    this.audioItems.forEach(audio => URL.revokeObjectURL(audio.previewUrl));
    this.audioItems = [];
    this.audioChunks = [];
    this.pendingAudioDeletes.clear();
    this.isAudioRecording = false;
    this.isStartingAudioRecording = false;
    this.isAudioLoading = false;
    this.audioDurationSeconds = 0;
    this.audioError = '';
    this.saveError = '';
  }

  requestDeleteNote(note: Note, event?: Event) {
    event?.stopPropagation();
    this.confirmDeleteNote = note;
  }

  cancelDeleteNote() {
    this.confirmDeleteNote = null;
  }

  confirmDeleteNoteAction() {
    const note = this.confirmDeleteNote;
    if (!note) return;

    this.api.deleteNote(note.id).subscribe({
      next: () => {
        const map = this.noteFolderMap();
        delete map[String(note.id)];
        this.saveNoteFolderMap(map);
        this.items = this.items.filter(item => item.id !== note.id);
        if (this.editingNote?.id === note.id) this.closeModal();
        this.confirmDeleteNote = null;
      },
      error: error => {
        console.error('Erro ao excluir nota:', error);
      }
    });
  }

  closeModal() {
    if (this.isSavingNote) return;
    this.resetAudioDraft();
    this.modal = null;
    this.modalTitle = '';
    this.modalContent = '';
    this.editingNote = null;
  }
  saveModal() {
    if (this.isSavingNote || this.isAudioRecording || this.isStartingAudioRecording) return;
    const title = this.modalTitle.trim();
    if (!title) return;
    if (this.modal === 'folder') {
      const folder: NoteFolder = { id: 'folder-' + Date.now(), name: title, fixed: false };
      this.folders = [...this.folders, folder]; this.saveFolders(); this.selectedFolderId = folder.id; this.closeModal(); return;
    }
    if (this.modal === 'note' && this.selectedFolderId) {
      this.isSavingNote = true;
      this.saveError = '';
      const request = this.editingNote
        ? this.api.updateNote(this.editingNote.id, { title, content: this.modalContent.trim() })
        : this.api.createNote({ title, content: this.modalContent.trim() });

      request.subscribe({
        next: note => {
          if (!this.editingNote) {
            const map = this.noteFolderMap();
            map[String(note.id)] = this.selectedFolderId!;
            this.saveNoteFolderMap(map);
          }
          this.editingNote = note;
          this.saveAudioForNote(note);
        },
        error: error => {
          this.isSavingNote = false;
          this.saveError = 'Não foi possível salvar a nota. Verifique sua conexão e tente novamente.';
          console.error('Erro ao salvar nota:', error);
          this.changeDetector.detectChanges();
        }
      });
    }
  }

  private saveAudioForNote(note: Note) {
    const pendingAudios = this.audioItems.filter(audio => !audio.storedOnServer);
    const audioIdsToDelete = [...this.pendingAudioDeletes];

    from(pendingAudios).pipe(
      concatMap(audio => this.api.saveNoteAudio(note.id, audio.blob).pipe(
        tap(saved => {
          audio.id = saved.id;
          audio.storedOnServer = true;
        })
      )),
      toArray(),
      concatMap(() => from(audioIdsToDelete).pipe(
        concatMap(audioId => this.api.deleteNoteAudio(note.id, audioId).pipe(
          tap(() => this.pendingAudioDeletes.delete(audioId))
        )),
        toArray()
      ))
    ).subscribe({
      next: () => this.finishSavingNote(),
      error: error => this.handleAudioSaveError(error)
    });
  }

  private finishSavingNote() {
    this.isSavingNote = false;
    this.load();
    this.closeModal();
    this.changeDetector.detectChanges();
  }

  private handleAudioSaveError(error: unknown) {
    this.isSavingNote = false;
    this.audioError = 'A nota foi salva, mas os áudios não foram totalmente atualizados. Suas gravações foram mantidas; tente salvar novamente.';
    console.error('Erro ao atualizar áudios da nota:', error);
    this.changeDetector.detectChanges();
  }
  moveNote(note: Note) {
    if (!this.folders.length) return;
    const names = this.folders.map((folder, index) => (index + 1) + '. ' + folder.name).join('\n');
    const choice = prompt('Mover "' + note.title + '" para qual pasta?\n\n' + names);
    const index = Number(choice) - 1;
    if (!Number.isInteger(index) || index < 0 || index >= this.folders.length) return;
    const map = this.noteFolderMap(); map[String(note.id)] = this.folders[index].id; this.saveNoteFolderMap(map);
  }
  trackFolder(folder: NoteFolder) { return folder.id; }
  trackNote(note: Note) { return note.id; }
}