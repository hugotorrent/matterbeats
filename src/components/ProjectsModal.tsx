import { useRef, useState } from 'react';
import type { Project } from '../audio/types';
import {
  deleteSavedProject,
  listSavedProjects,
  parseProjectFile,
  saveProjectToLibrary,
  serializeProjectFile,
  type SavedProject,
} from '../state/project';
import { DownloadIcon, FolderIcon, SaveIcon, TrashIcon } from './ui/icons';

interface ProjectsModalProps {
  project: Project;
  activeId: string | null;
  activeName: string;
  onClose: () => void;
  onLoadProject: (project: Project, meta: { id: string | null; name: string }) => void;
  onSaved: (meta: { id: string; name: string }) => void;
  onNotify: (msg: string) => void;
}

const fmtDate = (iso: string) => {
  try {
    return new Date(iso).toLocaleString('es-AR', {
      day: '2-digit',
      month: '2-digit',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return '';
  }
};

const countNotes = (p: Project) => p.tracks.reduce((acc, t) => acc + t.notes.length, 0);

const slugify = (s: string) =>
  (s
    .toLowerCase()
    .normalize('NFD')
    .replace(/[\u0300-\u036f]/g, '')
    .replace(/[^a-z0-9]+/g, '-')
    .replace(/^-|-$/g, '') || 'mi-beat');

export function ProjectsModal({
  project,
  activeId,
  activeName,
  onClose,
  onLoadProject,
  onSaved,
  onNotify,
}: ProjectsModalProps) {
  const [name, setName] = useState(activeName);
  const [savedList, setSavedList] = useState<SavedProject[]>(() => listSavedProjects());
  const fileRef = useRef<HTMLInputElement>(null);

  const handleSaveSlot = (asNew = false) => {
    const clean = name.trim() || 'Mi beat';
    const { list, saved } = saveProjectToLibrary(clean, project, asNew ? undefined : (activeId ?? undefined));
    setSavedList(list);
    onSaved({ id: saved.id, name: saved.name });
    onNotify(`Proyecto guardado: "${saved.name}"`);
  };

  const handleDownloadFile = () => {
    const clean = name.trim() || 'Mi beat';
    const json = serializeProjectFile(clean, project);
    const blob = new Blob([json], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${slugify(clean)}.ma77er.json`;
    document.body.appendChild(a);
    a.click();
    a.remove();
    setTimeout(() => URL.revokeObjectURL(url), 5000);
    onNotify(`Archivo descargado: ${slugify(clean)}.ma77er.json`);
  };

  const handleFileChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = parseProjectFile(text);
      if (!parsed) {
        onNotify('El archivo no es un proyecto válido de MA77ER');
        return;
      }
      const fallbackName = file.name.replace(/(\.(ma77er|pulse))?\.json$/i, '');
      const loadedName = parsed.name?.trim() || fallbackName || 'Proyecto importado';
      onLoadProject(parsed.project, { id: null, name: loadedName });
      onNotify(`Proyecto abierto: "${loadedName}"`);
      onClose();
    } catch {
      onNotify('No se pudo leer el archivo');
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/60 backdrop-blur-[2px]" onClick={onClose}>
      <div className="daw-panel flex max-h-[84vh] w-[480px] max-w-[94vw] flex-col overflow-hidden" onClick={(e) => e.stopPropagation()}>
        <div className="daw-titlebar flex h-8 shrink-0 items-center justify-between px-3">
          <span className="text-[11px] font-bold tracking-wider text-daw-100 uppercase">Guardar y abrir proyectos</span>
          <button onClick={onClose} className="rounded px-1.5 py-0.5 text-[12px] text-daw-400 hover:bg-daw-700 hover:text-white" title="Cerrar (Esc)">
            ✕
          </button>
        </div>

        <div className="flex min-h-0 flex-col gap-3 overflow-y-auto p-3">
          {/* Guardar actual / Archivo */}
          <div className="flex flex-col gap-2 rounded border border-black/60 bg-daw-900/70 p-2.5">
            <label className="text-[9.5px] font-bold tracking-wider text-daw-400 uppercase" htmlFor="ma77er-project-name">
              Nombre del beat actual ({project.bpm} BPM · {countNotes(project)} notas)
            </label>
            <div className="flex gap-1.5">
              <input
                id="ma77er-project-name"
                type="text"
                value={name}
                onChange={(e) => setName(e.target.value)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') handleSaveSlot(false);
                }}
                placeholder="Ej: Beat Trap Oscuro..."
                className="daw-input min-w-0 flex-1"
              />
              <button className="daw-btn text-accent" onClick={() => handleSaveSlot(false)} title={activeId ? 'Sobrescribir proyecto guardado' : 'Guardar en la app'}>
                <SaveIcon size={13} />
                {activeId ? 'Actualizar' : 'Guardar'}
              </button>
              {activeId && (
                <button className="daw-btn" onClick={() => handleSaveSlot(true)} title="Guardar como una copia nueva">
                  Guardar nuevo
                </button>
              )}
            </div>

            <div className="flex items-center gap-1.5 pt-1">
              <button className="daw-btn flex-1" onClick={handleDownloadFile} title="Descarga un archivo .ma77er.json en tu PC">
                <DownloadIcon size={13} />
                Descargar archivo (.ma77er.json)
              </button>
              <button className="daw-btn flex-1" onClick={() => fileRef.current?.click()} title="Cargar un archivo .ma77er.json desde tu PC">
                <FolderIcon size={13} />
                Abrir archivo…
              </button>
              <input ref={fileRef} type="file" accept=".json,.ma77er.json,.pulse.json,application/json" className="hidden" onChange={handleFileChange} />
            </div>
          </div>

          {/* Lista de proyectos guardados en la app */}
          <div className="flex flex-col gap-1.5">
            <div className="flex items-center justify-between">
              <span className="text-[9.5px] font-bold tracking-wider text-daw-400 uppercase">Guardados en este navegador ({savedList.length})</span>
            </div>

            {savedList.length === 0 ? (
              <div className="rounded border border-dashed border-daw-700 px-3 py-4 text-center text-[11px] text-daw-400">
                Todavía no guardaste ningún beat acá. Escribí un nombre arriba y tocá <b className="text-daw-200">Guardar</b>, o descargá un archivo <code className="text-accent">.ma77er.json</code>.
              </div>
            ) : (
              <div className="flex max-h-[220px] flex-col gap-1 overflow-y-auto pr-0.5">
                {savedList.map((item) => {
                  const isCurrent = item.id === activeId;
                  return (
                    <div
                      key={item.id}
                      className={`flex items-center gap-2 rounded border px-2.5 py-1.5 ${
                        isCurrent ? 'border-accent/60 bg-daw-750' : 'border-black/60 bg-daw-800/80'
                      }`}
                    >
                      <div className="min-w-0 flex-1">
                        <div className="flex items-center gap-1.5">
                          <span className="truncate text-[11.5px] font-semibold text-daw-100">{item.name}</span>
                          {isCurrent && <span className="rounded bg-accent/20 px-1 py-px text-[8.5px] font-bold text-accent">ACTIVO</span>}
                        </div>
                        <div className="font-mono text-[9.5px] text-daw-400">
                          {item.project.bpm} BPM · swing {Math.round(item.project.swing * 100)}% · {countNotes(item.project)} notas · {fmtDate(item.updatedAt)}
                        </div>
                      </div>
                      <button
                        className="daw-btn text-led"
                        onClick={() => {
                          onLoadProject(item.project, { id: item.id, name: item.name });
                          onNotify(`Proyecto cargado: "${item.name}"`);
                          onClose();
                        }}
                      >
                        Abrir
                      </button>
                      <button
                        className="daw-btn w-7 px-0 text-mute"
                        title="Eliminar de guardados"
                        onClick={() => setSavedList(deleteSavedProject(item.id))}
                      >
                        <TrashIcon size={13} />
                      </button>
                    </div>
                  );
                })}
              </div>
            )}
          </div>

          <p className="text-[10px] leading-relaxed text-daw-400">
            Tu sesión actual se guarda sola automáticamente al editar. Para pasar un beat a otra PC o tener copia de seguridad permanente, usá <b className="text-daw-200">Descargar archivo</b>.
          </p>
        </div>
      </div>
    </div>
  );
}
