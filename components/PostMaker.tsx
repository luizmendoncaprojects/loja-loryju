"use client";

import { Download, ImagePlus, Move, Share2, ZoomIn, ZoomOut } from "lucide-react";
import { useCallback, useRef, useState } from "react";
import { Button } from "@/components/ui/button";
import { Sheet, SheetContent, SheetDescription, SheetHeader, SheetTitle, SheetTrigger } from "@/components/ui/sheet";
import { Chip, Photo } from "@/components/ui.tsx";
import type { Product } from "@/lib/logic.ts";
import { CENTERED, drawPost, MAX_ZOOM, MIN_ZOOM, POST_FORMATS, POST_STYLES, type PhotoView, type PostFormat, type PostStyle } from "@/lib/post.ts";

export function PostMaker({ product }: { product: Product }) {
  return (
    <Sheet>
      <SheetTrigger asChild>
        <Button size="sm" variant="secondary" className="mr-2 h-10 rounded-full shadow-none">
          <ImagePlus /> Criar post
        </Button>
      </SheetTrigger>
      <SheetContent side="bottom" className="mx-auto max-h-[92dvh] max-w-md overflow-y-auto rounded-t-3xl">
        <SheetHeader className="pb-0">
          <SheetTitle className="font-display text-2xl font-normal">Criar post</SheetTitle>
          <SheetDescription>Usa o nome, o preço e as fotos já salvos da peça.</SheetDescription>
        </SheetHeader>
        {product.photos.length ? (
          <Editor product={product} />
        ) : (
          <p className="px-4 pb-8 text-sm text-muted-foreground">Adicione uma foto e salve a peça para criar o post.</p>
        )}
      </SheetContent>
    </Sheet>
  );
}

function Editor({ product }: { product: Product }) {
  const [format, setFormat] = useState<PostFormat>("story");
  const [style, setStyle] = useState<PostStyle>("foto");
  const [photo, setPhoto] = useState(product.photos[0]);
  const [file, setFile] = useState<File | null>(null);
  const [error, setError] = useState("");
  const [adjusting, setAdjusting] = useState(false);
  const [view, setView] = useState<PhotoView>(CENTERED);
  const slack = useRef({ slackX: 0, slackY: 0 });
  const last = useRef<{ x: number; y: number } | null>(null);

  const clamp = (n: number) => Math.max(-1, Math.min(1, n));
  /** Move a foto em px do canvas. */
  const move = (dx: number, dy: number) =>
    setView((v) => ({
      ...v,
      x: slack.current.slackX ? clamp(v.x + dx / slack.current.slackX) : 0,
      y: slack.current.slackY ? clamp(v.y + dy / slack.current.slackY) : 0,
    }));
  const zoomBy = (k: number) =>
    setView((v) => ({ ...v, zoom: Math.max(MIN_ZOOM, Math.min(MAX_ZOOM, v.zoom * k)) }));

  // redesenha quando o canvas entra na tela ou quando foto/formato mudam
  const canvasRef = useCallback(
    (canvas: HTMLCanvasElement | null) => {
      if (!canvas) return;
      let current = true;
      let timer: ReturnType<typeof setTimeout> | undefined;
      setFile(null);
      setError("");
      drawPost(canvas, product, photo, format, style, view, () => current)
        .then((s) => {
          if (!current || !s) return;
          slack.current = s;
          // espera parar de arrastar antes de gerar o arquivo
          timer = setTimeout(() => {
            canvas.toBlob((blob) => {
              if (blob && current) setFile(new File([blob], `loryju-${format}.jpg`, { type: "image/jpeg" }));
            }, "image/jpeg", 0.92);
          }, 200);
        })
        .catch(() => current && setError("Não foi possível gerar a imagem. Verifique a internet e tente de novo."));
      return () => {
        current = false;
        clearTimeout(timer);
      };
    },
    [product, photo, format, style, view],
  );

  const canShare = !!file && !!navigator.canShare?.({ files: [file] });

  function download() {
    const url = URL.createObjectURL(file!);
    const a = document.createElement("a");
    a.href = url;
    a.download = file!.name;
    a.click();
    setTimeout(() => URL.revokeObjectURL(url), 1000);
  }

  return (
    <div className="space-y-4 px-4 pb-6">
      <div className="flex gap-2">
        {(Object.keys(POST_FORMATS) as PostFormat[]).map((k) => (
          <Chip key={k} active={format === k} onClick={() => { setFormat(k); setView(CENTERED); }} className="h-11 flex-1">
            {POST_FORMATS[k].label} ({POST_FORMATS[k].hint})
          </Chip>
        ))}
      </div>

      <div className="flex gap-2" role="group" aria-label="Fundo do post">
        {(Object.keys(POST_STYLES) as PostStyle[]).map((k) => (
          <Chip key={k} active={style === k} onClick={() => { setStyle(k); setView(CENTERED); }} className="h-11 flex-1">
            {POST_STYLES[k]}
          </Chip>
        ))}
      </div>

      {product.photos.length > 1 && (
        <div className="flex gap-2" role="group" aria-label="Foto do post">
          {product.photos.map((src, i) => (
            <button
              key={src}
              type="button"
              aria-label={`Usar foto ${i + 1}`}
              aria-pressed={src === photo}
              onClick={() => { setPhoto(src); setView(CENTERED); }}
              className={`w-14 overflow-hidden rounded-lg border-2 ${src === photo ? "border-primary" : "border-transparent opacity-60"}`}
            >
              <Photo src={src} alt="" className="aspect-[3/4]" />
            </button>
          ))}
        </div>
      )}

      <canvas
        ref={canvasRef}
        role="img"
        aria-label={`Prévia do post de ${product.name}`}
        className={`mx-auto max-h-[48dvh] max-w-full rounded-xl border bg-muted ${adjusting ? "cursor-move touch-none ring-2 ring-primary" : ""}`}
        tabIndex={adjusting ? 0 : -1}
        onPointerDown={(e) => {
          if (!adjusting) return;
          e.currentTarget.setPointerCapture(e.pointerId);
          last.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerMove={(e) => {
          if (!last.current) return;
          const k = e.currentTarget.width / e.currentTarget.getBoundingClientRect().width;
          move((e.clientX - last.current.x) * k, (e.clientY - last.current.y) * k);
          last.current = { x: e.clientX, y: e.clientY };
        }}
        onPointerUp={() => (last.current = null)}
        onPointerCancel={() => (last.current = null)}
        onKeyDown={(e) => {
          const step = { ArrowLeft: [-40, 0], ArrowRight: [40, 0], ArrowUp: [0, -40], ArrowDown: [0, 40] }[e.key];
          if (!adjusting || !step) return;
          e.preventDefault();
          move(step[0], step[1]);
        }}
      />
      <div className="flex items-center justify-center gap-2">
        <Button type="button" variant={adjusting ? "default" : "outline"} className="h-11 rounded-full" aria-pressed={adjusting} onClick={() => setAdjusting((a) => !a)}>
          <Move /> {adjusting ? "Pronto" : "Ajustar foto"}
        </Button>
        {adjusting && (
          <>
            <Button type="button" variant="outline" className="size-11 rounded-full" aria-label="Diminuir foto" disabled={view.zoom <= MIN_ZOOM} onClick={() => zoomBy(1 / 1.15)}>
              <ZoomOut className="size-5" />
            </Button>
            <Button type="button" variant="outline" className="size-11 rounded-full" aria-label="Aumentar foto" disabled={view.zoom >= MAX_ZOOM} onClick={() => zoomBy(1.15)}>
              <ZoomIn className="size-5" />
            </Button>
            <Button type="button" variant="ghost" className="h-11 rounded-full" onClick={() => setView(CENTERED)}>
              Centralizar
            </Button>
          </>
        )}
      </div>
      {adjusting && <p className="text-center text-xs text-muted-foreground">Arraste a foto para posicionar.</p>}
      {error && <p role="alert" className="text-sm text-destructive">{error}</p>}

      <div className="flex gap-2">
        {canShare && (
          <Button className="h-12 flex-1 rounded-full" onClick={() => navigator.share({ files: [file!] }).catch(() => {})}>
            <Share2 /> Compartilhar
          </Button>
        )}
        <Button variant={canShare ? "outline" : "default"} className="h-12 flex-1 rounded-full" disabled={!file} onClick={download}>
          <Download /> Baixar imagem
        </Button>
      </div>
    </div>
  );
}
