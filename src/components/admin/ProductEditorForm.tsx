"use client";

import { useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";
import { slugify } from "@/lib/slugify";
import { AiGenerateButton } from "@/components/admin/AiGenerateButton";
import { FramingEditor } from "@/components/admin/FramingEditor";
import { ProductInstagramCard } from "@/components/admin/social/ProductInstagramCard";
import { AdminIcon } from "@/components/admin/AdminIcon";
import { formatPrice } from "@/lib/format-price";
import { FRAMES, frameStyle } from "@/lib/framing";
import { ImproveImageDialog } from "@/components/admin/ImproveImageDialog";
import { buildProductPhotoPrompt } from "@/lib/image-edit-prompt";

type Category = { id: string; name: string };
type Brand = { id: string; name: string };
type RelatedOption = { id: string; name: string };
export type ProductImageData = {
  url: string;
  mediaType: "IMAGE" | "VIDEO";
  posterUrl?: string | null;
  focalX: number;
  focalY: number;
  zoom: number;
};

export type ProductFormData = {
  id?: string;
  name: string;
  slug: string;
  shortDescription: string;
  description: string;
  materials: string;
  metaTitle: string;
  metaDescription: string;
  publicationStatus: "PUBLICADO" | "BORRADOR" | "ARCHIVADO";
  pieceStatus: "DISPONIBLE" | "TRABAJANDO_EN_ELLO" | "RESERVADO" | "VENDIDO" | "VENDIDO_POR_ENCARGO";
  featured: boolean;
  priceType: "STOCK" | "PERSONALIZADO";
  price: string;
  instagramUrl: string;
  tiktokUrl: string;
  categoryIds: string[];
  brandIds: string[];
  relatedIds: string[];
  mainImage: string;
  mainImageFocalX: number;
  mainImageFocalY: number;
  mainImageZoom: number;
  images: ProductImageData[];
};

// The form edits everything except media through this shape; media lives in a
// single ordered list (see `media` state) and is split back into
// mainImage + images only when saving.
type FormFields = Omit<ProductFormData, "mainImage" | "mainImageFocalX" | "mainImageFocalY" | "mainImageZoom" | "images">;

const EMPTY: ProductFormData = {
  name: "",
  slug: "",
  shortDescription: "",
  description: "",
  materials: "",
  metaTitle: "",
  metaDescription: "",
  publicationStatus: "BORRADOR",
  pieceStatus: "DISPONIBLE",
  featured: false,
  priceType: "PERSONALIZADO",
  price: "",
  instagramUrl: "",
  tiktokUrl: "",
  categoryIds: [],
  brandIds: [],
  relatedIds: [],
  mainImage: "",
  mainImageFocalX: 0.5,
  mainImageFocalY: 0.5,
  mainImageZoom: 1,
  images: [],
};

const PIECE_STATUS_OPTIONS: { value: ProductFormData["pieceStatus"]; label: string }[] = [
  { value: "DISPONIBLE", label: "Disponible" },
  { value: "TRABAJANDO_EN_ELLO", label: "Trabajando en ello" },
  { value: "RESERVADO", label: "Reservado" },
  { value: "VENDIDO", label: "Vendido" },
  { value: "VENDIDO_POR_ENCARGO", label: "Vendido por encargo" },
];

const INPUT = "w-full rounded-xl border border-admin-ink/16 bg-white px-4 py-3 text-[15px] outline-none transition focus:border-pink-deep focus:ring-3 focus:ring-pink/30";
const CARD = "flex flex-col gap-4 rounded-2xl border border-admin-ink/8 bg-white p-5 md:p-6";
const LABEL = "text-[14px] font-medium text-admin-ink";

/** Everything the AI can write. */
type AiField = "name" | "shortDescription" | "description" | "materials" | "metaTitle" | "metaDescription" | "categoryIds" | "brandIds" | "relatedIds";
const AI_FIELDS: AiField[] = ["name", "shortDescription", "description", "materials", "metaTitle", "metaDescription", "categoryIds", "brandIds", "relatedIds"];
const AI_STEPS = ["Mirando las fotos…", "Escribiendo la descripción…", "Eligiendo categoría y materiales…", "Preparando cómo saldrá en Google…"];
const isEmpty = (v: string | string[]) => v.length === 0;

type UploadResult = { url: string; mediaType: "image" | "video"; posterUrl?: string };

async function uploadMedia(file: File): Promise<UploadResult> {
  const formData = new FormData();
  formData.append("file", file);
  const res = await fetch("/api/admin/redes/upload", { method: "POST", body: formData });
  const json = await res.json();
  if (!res.ok) throw new Error(json.error ?? "No se ha podido subir el archivo");
  return json as UploadResult;
}

function toMediaList(data: ProductFormData): ProductImageData[] {
  const cover: ProductImageData[] = data.mainImage
    ? [{ url: data.mainImage, mediaType: "IMAGE", focalX: data.mainImageFocalX, focalY: data.mainImageFocalY, zoom: data.mainImageZoom }]
    : [];
  return [...cover, ...data.images];
}

function Chips<T extends { id: string; name: string }>({
  options,
  selected,
  onToggle,
}: {
  options: T[];
  selected: string[];
  onToggle: (id: string) => void;
}) {
  return (
    <div className="flex flex-wrap gap-2">
      {options.map((o) => {
        const on = selected.includes(o.id);
        return (
          <button
            key={o.id}
            type="button"
            onClick={() => onToggle(o.id)}
            aria-pressed={on}
            className={`min-h-9 rounded-full border px-3.5 py-1.5 text-[13.5px] transition ${on ? "border-admin-ink bg-admin-ink text-white" : "border-admin-ink/16 bg-white hover:border-admin-ink/40"}`}
          >
            {on ? "✓ " : ""}
            {o.name}
          </button>
        );
      })}
    </div>
  );
}

const AI_TAG = <span className="rounded-full bg-lilac-soft px-2 py-0.5 text-[12px] font-medium text-[#5E3A86]">Escrito por la IA</span>;

export function ProductEditorForm({
  initial,
  categories,
  brands,
  relatedOptions,
  instagram,
  autoFill = false,
}: {
  initial?: ProductFormData;
  categories: Category[];
  brands: Brand[];
  relatedOptions: RelatedOption[];
  /** Instagram status, only when editing a saved product. */
  instagram?: { url: string | null; posts: { id: string; status: string; scheduledFor: string | null }[] };
  /** Start writing the sheet as soon as it opens («Completar con IA» in the list). */
  autoFill?: boolean;
}) {
  const router = useRouter();
  const isEdit = Boolean(initial?.id);
  const [data, setData] = useState<FormFields>(() => {
    const { mainImage, mainImageFocalX, mainImageFocalY, mainImageZoom, images, ...fields } = initial ?? EMPTY;
    void [mainImage, mainImageFocalX, mainImageFocalY, mainImageZoom, images]; // media is held in `media` state instead
    return fields;
  });
  const [media, setMedia] = useState<ProductImageData[]>(() => toMediaList(initial ?? EMPTY));
  const [slugTouched, setSlugTouched] = useState(isEdit);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState("");
  const [uploadProgress, setUploadProgress] = useState<{ done: number; total: number } | null>(null);
  const [autofilling, setAutofilling] = useState(false);
  const [aiStep, setAiStep] = useState(0);
  const [notes, setNotes] = useState("");
  const [aiFields, setAiFields] = useState<Set<AiField>>(new Set()); // written by the AI and not touched since
  const [beforeAi, setBeforeAi] = useState<FormFields | null>(null); // to undo the last run
  const [open, setOpen] = useState(isEdit); // the rest of the sheet, folded until there is something to check
  const [dirty, setDirty] = useState(false);
  const sheetRef = useRef<HTMLDivElement>(null);
  const [framingUrl, setFramingUrl] = useState<string | null>(null); // url of the photo being framed
  const [improving, setImproving] = useState<string | null>(null); // url of the photo being improved with AI
  const fileInputRef = useRef<HTMLInputElement>(null);

  function touch(key: string) {
    setDirty(true);
    setAiFields((f) => {
      if (!f.has(key as AiField)) return f;
      const next = new Set(f);
      next.delete(key as AiField);
      return next;
    });
  }

  function set<K extends keyof FormFields>(key: K, value: FormFields[K]) {
    setData((d) => ({ ...d, [key]: value }));
    touch(key);
  }

  function toggle(key: "categoryIds" | "brandIds" | "relatedIds", id: string) {
    setData((d) => ({ ...d, [key]: d[key].includes(id) ? d[key].filter((x) => x !== id) : [...d[key], id] }));
    touch(key);
  }

  function onNameChange(name: string) {
    set("name", name);
    if (!slugTouched) set("slug", slugify(name));
  }

  const aiContext = useMemo(
    () => ({
      name: data.name,
      shortDescription: data.shortDescription,
      description: data.description,
      materials: data.materials,
      categories: categories.filter((c) => data.categoryIds.includes(c.id)).map((c) => c.name),
      brands: brands.filter((b) => data.brandIds.includes(b.id)).map((b) => b.name),
      price: data.price,
      priceType: data.priceType,
      metaTitle: data.metaTitle,
      metaDescription: data.metaDescription,
    }),
    [data.name, data.shortDescription, data.description, data.materials, data.categoryIds, data.brandIds, data.price, data.priceType, data.metaTitle, data.metaDescription, categories, brands]
  );

  // Uploads one file at a time: each one is re-encoded server side (sharp /
  // ffmpeg), and doing several in parallel spikes the VPS memory.
  async function onFilesPick(files: FileList) {
    const list = Array.from(files);
    setError("");
    setDirty(true);
    setUploadProgress({ done: 0, total: list.length });
    let failed = 0;
    for (const [index, file] of list.entries()) {
      try {
        const u = await uploadMedia(file);
        setMedia((m) => [
          ...m,
          {
            url: u.url,
            mediaType: u.mediaType === "video" ? "VIDEO" : "IMAGE",
            posterUrl: u.posterUrl,
            focalX: 0.5,
            focalY: 0.5,
            zoom: 1,
          },
        ]);
      } catch {
        failed++;
      }
      setUploadProgress({ done: index + 1, total: list.length });
    }
    setUploadProgress(null);
    if (failed) setError(`No se ${failed === 1 ? "ha podido subir 1 archivo" : `han podido subir ${failed} archivos`}.`);
    if (fileInputRef.current) fileInputRef.current.value = "";
  }

  function removeMedia(url: string) {
    setDirty(true);
    setMedia((m) => m.filter((i) => i.url !== url));
  }

  function setFraming(url: string, framing: { focalX: number; focalY: number; zoom: number }) {
    setDirty(true);
    setMedia((m) => m.map((i) => (i.url === url ? { ...i, ...framing } : i)));
  }

  function moveMedia(index: number, target: number) {
    if (target < 0 || target >= media.length) return;
    setDirty(true);
    setMedia((m) => {
      const next = [...m];
      const [item] = next.splice(index, 1);
      next.splice(target, 0, item);
      return next;
    });
  }

  const photoUrls = media.filter((m) => m.mediaType === "IMAGE").map((m) => m.url);
  const canFill = photoUrls.length > 0 || data.name.trim().length > 0;
  const missing = AI_FIELDS.filter((k) => k !== "brandIds" && k !== "relatedIds" && isEmpty(data[k]));

  // The AI writes the sheet from the photos and whatever she typed. It fills the
  // empty fields and rewrites its own; what she wrote herself is never touched.
  async function autofill() {
    setAutofilling(true);
    setAiStep(0);
    setError("");
    const ticker = setInterval(() => setAiStep((i) => Math.min(i + 1, AI_STEPS.length - 1)), 5000);
    try {
      const ownName = aiFields.has("name") ? "" : data.name;
      const res = await fetch("/api/admin/productos/autorrellenar", {
        method: "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ imageUrls: photoUrls, notes, name: ownName || (photoUrls.length ? "" : data.name), priceType: data.priceType, productId: initial?.id }),
      });
      const json = await res.json().catch(() => ({}));
      if (!res.ok) throw new Error(json.error);
      const written = new Set<AiField>();
      const next: FormFields = { ...data };
      for (const key of AI_FIELDS) {
        const value = json[key] as string | string[] | undefined;
        if (!value || isEmpty(value) || !(isEmpty(data[key]) || aiFields.has(key))) continue;
        (next as Record<AiField, string | string[]>)[key] = value;
        written.add(key);
      }
      if (!slugTouched && written.has("name")) next.slug = slugify(next.name);
      setBeforeAi(data);
      setData(next);
      setAiFields(written);
      setDirty(true);
      setOpen(true);
      requestAnimationFrame(() => sheetRef.current?.scrollIntoView({ behavior: "smooth", block: "start" }));
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "No se ha podido rellenar con IA. Prueba otra vez.");
    } finally {
      clearInterval(ticker);
      setAutofilling(false);
    }
  }

  function undoAi() {
    if (!beforeAi) return;
    setData((d) => {
      const next = { ...d };
      for (const key of aiFields) (next as Record<AiField, string | string[]>)[key] = beforeAi[key];
      if (!slugTouched) next.slug = slugify(next.name);
      return next;
    });
    setAiFields(new Set());
    setBeforeAi(null);
  }

  const autoStarted = useRef(false);
  useEffect(() => {
    if (!autoFill || autoStarted.current || !canFill) return;
    autoStarted.current = true;
    autofill();
    // eslint-disable-next-line react-hooks/exhaustive-deps -- once, when it opens
  }, []);

  // Leaving with unsaved work asks first.
  useEffect(() => {
    if (!dirty) return;
    const warn = (e: BeforeUnloadEvent) => e.preventDefault();
    window.addEventListener("beforeunload", warn);
    return () => window.removeEventListener("beforeunload", warn);
  }, [dirty]);

  // The cover is the first photo in the list (videos can't be a cover).
  const coverIndex = media.findIndex((i) => i.mediaType === "IMAGE");

  async function save(publicationStatus?: ProductFormData["publicationStatus"]) {
    if (!data.name.trim()) {
      setError("Falta el nombre. Escríbelo o pulsa «Rellenar con IA» y te propongo uno.");
      window.scrollTo({ top: 0, behavior: "smooth" });
      return;
    }
    setLoading(true);
    setError("");
    const cover = coverIndex >= 0 ? media[coverIndex] : null;
    const payload: ProductFormData = {
      ...data,
      publicationStatus: publicationStatus ?? data.publicationStatus,
      mainImage: cover?.url ?? "",
      mainImageFocalX: cover?.focalX ?? 0.5,
      mainImageFocalY: cover?.focalY ?? 0.5,
      mainImageZoom: cover?.zoom ?? 1,
      images: media.filter((_, i) => i !== coverIndex),
    };
    try {
      const res = await fetch(isEdit ? `/api/admin/productos/${initial!.id}` : "/api/admin/productos", {
        method: isEdit ? "PATCH" : "POST",
        headers: { "Content-Type": "application/json" },
        body: JSON.stringify(payload),
      });
      if (!res.ok) {
        const json = await res.json().catch(() => ({}));
        throw new Error(json.error);
      }
      setDirty(false);
      router.push("/admin/productos");
      router.refresh();
    } catch (err) {
      setError(err instanceof Error && err.message ? err.message : "No se ha podido guardar. Revisa los campos.");
    } finally {
      setLoading(false);
    }
  }

  const uploading = uploadProgress !== null;
  const saveButtons = (
    <>
      <button
        type="button"
        onClick={() => save("BORRADOR")}
        disabled={loading || uploading || autofilling}
        className="min-h-11 flex-1 rounded-full border border-admin-ink/16 bg-white px-4 text-[14.5px] font-medium transition hover:border-admin-ink/40 disabled:opacity-60"
      >
        Guardar borrador
      </button>
      <button
        type="button"
        onClick={() => save("PUBLICADO")}
        disabled={loading || uploading || autofilling}
        className="min-h-11 flex-1 rounded-full bg-admin-ink px-4 text-[14.5px] font-medium text-white transition hover:bg-pink-deep disabled:opacity-60"
      >
        {loading ? "Guardando…" : data.publicationStatus === "PUBLICADO" ? "Guardar cambios" : "Publicar"}
      </button>
    </>
  );

  return (
    <div className="mx-auto flex w-full max-w-6xl flex-col gap-5 p-5 md:p-8">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div className="flex flex-col gap-1">
          <Link href="/admin/productos" className="text-xs text-admin-ink-soft">‹ Productos</Link>
          <h1 className="font-serif text-2xl font-normal">{isEdit ? data.name || "Editar producto" : "Nuevo producto"}</h1>
        </div>
        {isEdit && data.publicationStatus === "PUBLICADO" && (
          <a href={`/producto/${data.slug}`} target="_blank" rel="noreferrer" className="rounded-full border border-admin-ink/16 bg-white px-4 py-2 text-sm font-medium">
            Ver en la tienda ↗
          </a>
        )}
      </div>

      {error && <p className="rounded-lg bg-admin-accent-soft px-4 py-3 text-sm text-admin-danger">{error}</p>}

      <div className="grid grid-cols-1 items-start gap-5 lg:grid-cols-[minmax(0,1fr)_320px]">
      <div className="flex min-w-0 flex-col gap-5">

      {/* 1. Photos */}
      <div className={CARD}>
        <div className="flex flex-col gap-0.5">
          <span className="font-serif text-lg font-medium">1. Sube las fotos</span>
          <span className="text-[13.5px] text-admin-ink-soft">
            {media.length ? "La primera es la portada. Toca una foto para encuadrarla." : "Con el móvil vale. También puedes subir vídeos."}
          </span>
        </div>

        <input
          ref={fileInputRef}
          type="file"
          accept="image/*,video/*"
          multiple
          className="hidden"
          onChange={(e) => {
            if (e.target.files?.length) onFilesPick(e.target.files);
          }}
        />

        <div
          className={media.length ? "grid grid-cols-2 gap-3 sm:grid-cols-3 xl:grid-cols-4" : ""}
          onDragOver={(e) => e.preventDefault()}
          onDrop={(e) => {
            e.preventDefault();
            if (!uploading && e.dataTransfer.files.length) onFilesPick(e.dataTransfer.files);
          }}
        >
          {media.map((item, index) => (
            <div key={item.url} className="relative flex flex-col gap-1.5">
              <button
                type="button"
                onClick={() => item.mediaType === "IMAGE" && setFramingUrl(item.url)}
                className="relative aspect-[4/5] overflow-hidden rounded-lg bg-admin-bg"
                aria-label="Ajustar encuadre"
              >
                {/* eslint-disable-next-line @next/next/no-img-element -- admin preview with the shop's exact crop */}
                <img
                  src={item.mediaType === "VIDEO" ? item.posterUrl ?? item.url : item.url}
                  alt=""
                  className="h-full w-full object-cover"
                  style={frameStyle(item)}
                />
              </button>
              {item.mediaType === "IMAGE" && (
                <button
                  type="button"
                  onClick={() => setImproving(item.url)}
                  className="absolute bottom-[42px] right-1.5 rounded-full bg-admin-ink/85 px-2.5 py-1.5 text-[12px] font-medium text-white"
                >
                  ✨ Mejorar
                </button>
              )}
              {index === coverIndex && (
                <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-pink px-2 py-0.5 text-[10px] font-medium text-admin-ink">
                  Portada
                </span>
              )}
              {item.mediaType === "VIDEO" && (
                <span className="pointer-events-none absolute left-1.5 top-1.5 rounded-full bg-black/60 px-2 py-0.5 text-[10px] font-medium uppercase tracking-wide text-white">
                  Vídeo
                </span>
              )}
              <button
                type="button"
                onClick={() => removeMedia(item.url)}
                className="absolute right-1.5 top-1.5 flex h-7 w-7 items-center justify-center rounded-full bg-black/60 text-sm text-white"
                aria-label="Quitar"
              >
                ×
              </button>
              <div className="flex items-center justify-between gap-1">
                <div className="flex gap-1">
                  <button
                    type="button"
                    onClick={() => moveMedia(index, index - 1)}
                    disabled={index === 0}
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-admin-ink/14 text-sm disabled:opacity-30"
                    aria-label="Mover antes"
                  >
                    ‹
                  </button>
                  <button
                    type="button"
                    onClick={() => moveMedia(index, index + 1)}
                    disabled={index === media.length - 1}
                    className="flex h-8 w-8 items-center justify-center rounded-md border border-admin-ink/14 text-sm disabled:opacity-30"
                    aria-label="Mover después"
                  >
                    ›
                  </button>
                </div>
                {item.mediaType === "IMAGE" && index !== coverIndex && (
                  <button
                    type="button"
                    onClick={() => moveMedia(index, 0)}
                    className="text-[11px] font-medium text-admin-link underline"
                  >
                    Hacer portada
                  </button>
                )}
              </div>
            </div>
          ))}
          <button
            type="button"
            onClick={() => fileInputRef.current?.click()}
            disabled={uploading}
            className={`flex flex-col items-center justify-center gap-2 rounded-xl border-2 border-dashed border-pink bg-admin-accent-soft/50 text-[15px] font-medium text-admin-ink transition hover:bg-admin-accent-soft disabled:opacity-60 ${media.length ? "aspect-[4/5]" : "h-44 w-full md:h-52"}`}
          >
            {uploading ? (
              <span>
                Subiendo {Math.min(uploadProgress.done + 1, uploadProgress.total)} de {uploadProgress.total}…
              </span>
            ) : (
              <>
                <AdminIcon name="photos" className="h-8 w-8 text-pink-deep" />
                <span>{media.length ? "Añadir más" : "Añadir fotos"}</span>
                {!media.length && <span className="hidden text-[13px] font-normal text-admin-ink-soft md:block">o arrástralas aquí</span>}
              </>
            )}
          </button>
        </div>
      </div>

      {/* 2. The basics: all she has to type */}
      <div className={CARD}>
        <div className="flex flex-col gap-0.5">
          <span className="font-serif text-lg font-medium">2. Lo básico</span>
          <span className="text-[13.5px] text-admin-ink-soft">Con el precio basta. El nombre y las notas son opcionales.</span>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div className="flex flex-col gap-1.5">
            <span className={LABEL}>¿Cómo se vende?</span>
            <div className="flex rounded-xl bg-admin-bg p-1" role="group" aria-label="Cómo se vende">
              {(
                [
                  ["PERSONALIZADO", "Por encargo"],
                  ["STOCK", "Ya está hecha"],
                ] as const
              ).map(([value, label]) => (
                <button
                  key={value}
                  type="button"
                  aria-pressed={data.priceType === value}
                  onClick={() => set("priceType", value)}
                  className={`min-h-10 flex-1 rounded-lg text-[14.5px] font-medium transition ${data.priceType === value ? "bg-white shadow-[0_1px_4px_rgba(42,27,46,.16)]" : "text-admin-ink-soft"}`}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>
          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Precio</span>
            <span className="relative">
              <input type="number" min="0" step="0.5" inputMode="decimal" value={data.price} onChange={(e) => set("price", e.target.value)} placeholder="0" className={`${INPUT} pr-10`} />
              <span className="pointer-events-none absolute right-4 top-1/2 -translate-y-1/2 text-admin-ink-soft">€</span>
            </span>
            <span className="text-[13px] text-admin-ink-soft">
              {Number(data.price) > 0 ? `En la tienda: «${data.priceType === "PERSONALIZADO" ? "desde " : ""}${data.price} €»` : "Sin precio se ve «Consultar precio»."}
            </span>
          </label>
        </div>
        <label className="flex flex-col gap-1.5">
          <span className="flex items-center gap-2">
            <span className={LABEL}>Nombre</span>
            {aiFields.has("name") && AI_TAG}
          </span>
          <input value={data.name} onChange={(e) => onNameChange(e.target.value)} placeholder="Déjalo vacío y la IA te propone uno" className={INPUT} />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>Algo que deba saber la IA</span>
          <textarea value={notes} onChange={(e) => setNotes(e.target.value)} rows={2} placeholder="Mide 25 cm, es para bebés, se puede hacer en otros colores…" className={INPUT} />
        </label>
      </div>

      {/* 3. The AI writes the rest */}
      <div className="flex flex-col gap-4 rounded-2xl bg-admin-ink p-5 text-white md:flex-row md:items-center md:justify-between md:p-6">
        <div className="flex flex-col gap-1" aria-live="polite">
          <span className="font-serif text-lg font-medium">3. La IA rellena el resto</span>
          <span className="text-[14px] text-white/80">
            {autofilling
              ? AI_STEPS[aiStep]
              : aiFields.size
                ? "Listo. Repasa los textos de abajo y publica."
                : missing.length
                  ? "Descripción, materiales, categoría, Google y piezas relacionadas. Lo que hayas escrito tú no se toca."
                  : "La ficha ya está completa."}
          </span>
        </div>
        <div className="flex shrink-0 flex-wrap items-center gap-2">
          {beforeAi && !autofilling && aiFields.size > 0 && (
            <button type="button" onClick={undoAi} className="min-h-11 rounded-full px-4 text-[14.5px] font-medium text-white/85 hover:text-white">
              Deshacer
            </button>
          )}
          <button
            type="button"
            onClick={autofill}
            disabled={autofilling || uploading || !canFill || (missing.length === 0 && aiFields.size === 0)}
            className="flex min-h-12 items-center justify-center gap-2 rounded-full bg-pink px-6 text-[15.5px] font-semibold text-admin-ink transition hover:bg-white disabled:opacity-50"
          >
            {autofilling ? <span aria-hidden="true" className="h-4 w-4 animate-spin rounded-full border-2 border-admin-ink/25 border-t-admin-ink" /> : <span aria-hidden="true">✨</span>}
            {autofilling ? "Escribiendo…" : aiFields.size ? "Escribir otra versión" : "Rellenar con IA"}
          </button>
        </div>
        {!canFill && <span className="text-[13px] text-white/75 md:hidden">Sube una foto o escribe el nombre para empezar.</span>}
      </div>

      {/* The rest of the sheet: folded on a new product until the AI (or she) fills it */}
      <div ref={sheetRef} className="scroll-mt-20">
        {open ? (
          <div className={CARD}>
            <span className="font-serif text-lg font-medium">Ficha</span>
            <div className="flex flex-col gap-2">
              <span className="flex items-center gap-2"><span className={LABEL}>Categoría</span>{aiFields.has("categoryIds") && AI_TAG}</span>
              <Chips options={categories} selected={data.categoryIds} onToggle={(id) => toggle("categoryIds", id)} />
              {data.categoryIds.length === 0 && <span className="text-[13px] text-admin-ink-soft">Sin categoría no aparecerá en los filtros de la tienda.</span>}
            </div>
        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2"><span className={LABEL}>Frase corta</span>{aiFields.has("shortDescription") && AI_TAG}</span>
            <AiGenerateButton field="shortDescription" context={aiContext} onGenerated={(text) => set("shortDescription", text)} />
          </div>
          <input
            value={data.shortDescription}
            onChange={(e) => set("shortDescription", e.target.value)}
            placeholder="Una línea que aparece debajo de la foto en el catálogo"
            className={INPUT}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <div className="flex items-center justify-between">
            <span className="flex items-center gap-2"><span className={LABEL}>Descripción</span>{aiFields.has("description") && AI_TAG}</span>
            <AiGenerateButton field="description" context={aiContext} onGenerated={(text) => set("description", text)} />
          </div>
          <textarea
            value={data.description}
            onChange={(e) => set("description", e.target.value)}
            rows={5}
            placeholder="Cuéntale a la clienta cómo es la pieza: tamaño, detalles, para quién es ideal…"
            className={INPUT}
          />
        </label>
        <label className="flex flex-col gap-1.5">
          <span className="flex items-center gap-2"><span className={LABEL}>Materiales</span>{aiFields.has("materials") && AI_TAG}</span>
          <textarea
            value={data.materials}
            onChange={(e) => set("materials", e.target.value)}
            rows={3}
            placeholder={"Un material por línea:\nAlgodón 100 %\nRelleno antialérgico"}
            className={INPUT}
          />
        </label>
          </div>
        ) : (
          <button type="button" onClick={() => setOpen(true)} className="min-h-11 w-full rounded-2xl text-center text-[14.5px] font-medium text-admin-link hover:underline">
            Prefiero escribir la ficha yo
          </button>
        )}
      </div>

      {/* 5. Advanced: everything here has a sensible automatic default */}
      <details className={`group rounded-2xl border border-admin-ink/8 bg-white ${open ? "" : "hidden"}`}>
        <summary className="flex cursor-pointer list-none items-center justify-between p-5 md:p-6">
          <span className="flex flex-col">
            <span className="font-serif text-lg font-medium">Más opciones</span>
            <span className="text-xs text-admin-faint">Personaje, Google, piezas relacionadas y redes. Ya tienen un valor automático.</span>
          </span>
          <span className="text-admin-ink-soft transition group-open:rotate-90">›</span>
        </summary>

        <div className="flex flex-col gap-6 border-t border-admin-ink/8 p-5 md:p-6">
          <div className="flex flex-col gap-2">
            <span className="flex items-center gap-2"><span className={LABEL}>Personaje o colección</span>{aiFields.has("brandIds") && AI_TAG}</span>
            {brands.length ? (
              <Chips options={brands} selected={data.brandIds} onToggle={(id) => toggle("brandIds", id)} />
            ) : (
              <span className="text-xs text-admin-faint">Aún no hay personajes creados.</span>
            )}
          </div>

          <label className="flex flex-col gap-1.5">
            <span className={LABEL}>Dirección de la página</span>
            <div className="flex items-center gap-1 rounded-lg border border-admin-ink/14 bg-admin-bg px-4 py-2.5">
              <span className="font-mono text-xs text-admin-faint">mundolana.es/producto/</span>
              <input
                value={data.slug}
                onChange={(e) => {
                  setSlugTouched(true);
                  set("slug", e.target.value);
                }}
                className="min-w-0 flex-1 bg-transparent font-mono text-xs outline-none"
              />
            </div>
            <span className="text-xs text-admin-faint">
              {slugTouched ? "Editada a mano." : "Se crea sola a partir del nombre."}
            </span>
          </label>

          <div className="flex flex-col gap-4">
            <span className="flex items-center gap-2"><span className={LABEL}>Cómo aparece en Google</span>{aiFields.has("metaTitle") && AI_TAG}</span>
            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-admin-ink-soft">Título (hasta 60 caracteres)</span>
                <AiGenerateButton field="productMetaTitle" context={aiContext} onGenerated={(text) => set("metaTitle", text)} />
              </div>
              <input
                value={data.metaTitle}
                onChange={(e) => set("metaTitle", e.target.value)}
                placeholder="Si lo dejas vacío se usa el nombre del producto"
                className={INPUT}
              />
            </label>
            <label className="flex flex-col gap-1.5">
              <div className="flex items-center justify-between">
                <span className="text-xs text-admin-ink-soft">Descripción (hasta 155 caracteres)</span>
                <AiGenerateButton field="productMetaDescription" context={aiContext} onGenerated={(text) => set("metaDescription", text)} />
              </div>
              <textarea
                value={data.metaDescription}
                onChange={(e) => set("metaDescription", e.target.value)}
                rows={3}
                placeholder="Si lo dejas vacío se usa la frase corta"
                className={INPUT}
              />
            </label>
          </div>

          <div className="flex flex-col gap-2">
            <span className="flex items-center gap-2"><span className={LABEL}>También te puede gustar</span>{aiFields.has("relatedIds") && AI_TAG}</span>
            <Chips options={relatedOptions} selected={data.relatedIds} onToggle={(id) => toggle("relatedIds", id)} />
            <span className="text-xs text-admin-faint">Piezas que se muestran al final de la ficha.</span>
          </div>

          <div className="flex flex-col gap-3">
            <span className={LABEL}>Esta pieza en redes</span>
            <input
              value={data.instagramUrl}
              onChange={(e) => set("instagramUrl", e.target.value)}
              placeholder="Enlace del post de Instagram"
              className={INPUT}
            />
            <input
              value={data.tiktokUrl}
              onChange={(e) => set("tiktokUrl", e.target.value)}
              placeholder="Enlace del vídeo de TikTok"
              className={INPUT}
            />
          </div>

          {isEdit && data.publicationStatus !== "ARCHIVADO" && (
            <button
              type="button"
              onClick={() => save("ARCHIVADO")}
              disabled={loading || uploading}
              className="self-start text-sm font-medium text-admin-danger disabled:opacity-60"
            >
              Archivar producto (deja de verse en la tienda)
            </button>
          )}
        </div>
      </details>
      </div>

      {/* Right column: publishing, price and where it shows, always in view on desktop */}
      <aside className="flex flex-col gap-5 lg:sticky lg:top-6">
        <div className={CARD}>
          <div className="flex items-center justify-between gap-2">
            <span className="font-serif text-lg font-medium">Publicación</span>
            <span
              className="rounded-full px-2.5 py-1 text-[11px] font-medium"
              style={
                data.publicationStatus === "PUBLICADO"
                  ? { background: "#DDF0E4", color: "#2F6B48" }
                  : { background: "#FBE7F1", color: "#8C2F60" }
              }
            >
              {{ PUBLICADO: "En la tienda", BORRADOR: "Borrador", ARCHIVADO: "Archivado" }[data.publicationStatus]}
            </span>
          </div>
          <span className="text-xs text-admin-ink-soft">
            {data.publicationStatus === "PUBLICADO" ? "Los cambios se ven en la tienda al guardar." : "Solo tú lo ves hasta que lo publiques."}
          </span>
          <div className="hidden flex-col gap-2 md:flex">{saveButtons}</div>
        </div>
      {/* How the card will look in the shop */}
      <div className={`${CARD} hidden lg:flex`}>
        <span className="font-serif text-lg font-medium">Así se verá en la tienda</span>
        <div className="mx-auto flex w-[210px] flex-col gap-2.5">
          <div className="relative aspect-[4/5] overflow-hidden rounded-2xl bg-cream">
            {coverIndex >= 0 ? (
              // eslint-disable-next-line @next/next/no-img-element -- same crop as the shop card
              <img src={media[coverIndex].url} alt="" className="h-full w-full object-cover" style={frameStyle(media[coverIndex])} />
            ) : (
              // eslint-disable-next-line @next/next/no-img-element -- static picture
              <img src="/lana/ovillo.webp" alt="" className="h-full w-full object-contain p-8 opacity-60" />
            )}
          </div>
          <div className="flex flex-col gap-0.5">
            <span className="line-clamp-2 text-[15.5px] font-semibold leading-snug">{data.name || "Nombre de la pieza"}</span>
            <span className="text-[14px]">{formatPrice(data.price || 0, data.priceType)}</span>
          </div>
        </div>
      </div>

      <div className={CARD}>
        <label className="flex flex-col gap-1.5">
          <span className={LABEL}>¿Cómo está la pieza?</span>
          <select
            value={data.pieceStatus}
            onChange={(e) => set("pieceStatus", e.target.value as ProductFormData["pieceStatus"])}
            className={INPUT}
          >
            {PIECE_STATUS_OPTIONS.map((o) => (
              <option key={o.value} value={o.value}>
                {o.label}
              </option>
            ))}
          </select>
        </label>
        <label className="flex items-center gap-2.5 text-sm text-admin-ink/85">
          <input
            type="checkbox"
            checked={data.featured}
            onChange={(e) => set("featured", e.target.checked)}
            className="h-4 w-4 accent-pink"
          />
          Destacar en la portada de la tienda
        </label>
      </div>

        {isEdit && instagram && <ProductInstagramCard productId={initial!.id!} instagramUrl={instagram.url} posts={instagram.posts} />}
      </aside>
      </div>

      {improving && (
        <ImproveImageDialog
          title="Mejorar esta foto"
          prompt={buildProductPhotoPrompt({ name: data.name || "pieza de crochet", description: data.description })}
          originalUrl={improving}
          onUploaded={(url) =>
            setMedia((m) => m.map((i) => (i.url === improving ? { ...i, url, focalX: 0.5, focalY: 0.5, zoom: 1 } : i)))
          }
          onClose={() => setImproving(null)}
        />
      )}

      {framingUrl && (() => {
        const item = media.find((m) => m.url === framingUrl);
        if (!item || item.mediaType !== "IMAGE") return null;
        return (
          <FramingEditor
            src={item.url}
            value={item}
            frames={FRAMES.product}
            onChange={(v) => setFraming(item.url, v)}
            onClose={() => setFramingUrl(null)}
          />
        );
      })()}

      {/* Mobile sticky save bar, above the bottom tabs */}
      <div className="fixed inset-x-0 bottom-[calc(57px+env(safe-area-inset-bottom))] z-20 flex gap-2.5 border-t border-admin-ink/10 bg-white/95 px-4 py-3 backdrop-blur md:hidden">
        {saveButtons}
      </div>
      <div className="h-16 md:hidden" />
    </div>
  );
}
