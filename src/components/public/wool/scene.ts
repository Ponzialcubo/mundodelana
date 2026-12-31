import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildPiece, type Colors, type Piece } from "@/lib/wool/crochet";
import type { PieceKey } from "@/lib/wool/colors";

export type SceneOptions = {
  piece: PieceKey;
  colors: Colors;
  /** Works the piece stitch by stitch when it appears. */
  intro: boolean;
  /** No movement at all (reduced motion). */
  still: boolean;
  /** Full turns (globe) instead of a gentle sway (characters). */
  spin: boolean;
  /** Slight framing changes: 1 fills the canvas. */
  zoom: number;
  onReady?: () => void;
};

export type WoolScene = {
  setColors: (c: Colors) => void;
  /** Drives how much is worked from outside (scroll); null gives control back. */
  setProgress: (t: number) => void;
  dispose: () => void;
};

const INTRO_MS = 2600;
const ease = (t: number) => (t < 0.5 ? 2 * t * t : 1 - Math.pow(-2 * t + 2, 2) / 2);

/** Aluminium hook with a soft grip, tip at the origin. */
function buildHook() {
  const g = new THREE.Group();
  const metal = new THREE.MeshStandardMaterial({ color: "#E9C7DA", roughness: 0.25, metalness: 0.75 });
  const grip = new THREE.MeshStandardMaterial({ color: "#A63A73", roughness: 0.55 });
  const shaft = new THREE.CylinderGeometry(0.032, 0.036, 1, 14);
  shaft.translate(0, 0.52, 0);
  const curl = new THREE.TorusGeometry(0.042, 0.021, 8, 14, Math.PI * 1.15);
  curl.rotateZ(Math.PI * 0.95);
  curl.translate(0.03, 0.02, 0);
  const handle = new THREE.CapsuleGeometry(0.062, 0.5, 6, 14);
  handle.translate(0, 1.2, 0);
  g.add(new THREE.Mesh(shaft, metal), new THREE.Mesh(curl, metal), new THREE.Mesh(handle, grip));
  return { group: g, dispose: () => [shaft, curl, handle, metal, grip].forEach((d) => d.dispose()) };
}

/** The strand that runs from the hook out of the frame: one tube whose rings are moved each frame. */
function buildStrand(color: string) {
  const SEG = 48;
  const RAD = 6;
  const g = new THREE.BufferGeometry();
  const pos = new THREE.BufferAttribute(new Float32Array((SEG + 1) * RAD * 3), 3);
  const nor = new THREE.BufferAttribute(new Float32Array((SEG + 1) * RAD * 3), 3);
  const idx: number[] = [];
  for (let i = 0; i < SEG; i++)
    for (let j = 0; j < RAD; j++) {
      const a = i * RAD + j;
      const b = i * RAD + ((j + 1) % RAD);
      idx.push(a, b, a + RAD, b, b + RAD, a + RAD);
    }
  g.setIndex(idx);
  g.setAttribute("position", pos);
  g.setAttribute("normal", nor);
  const mat = new THREE.MeshStandardMaterial({ color, roughness: 0.95 });
  const mesh = new THREE.Mesh(g, mat);
  mesh.frustumCulled = false;
  const c = new THREE.CatmullRomCurve3([new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3(), new THREE.Vector3()]);
  const p = new THREE.Vector3();
  const t = new THREE.Vector3();
  const n = new THREE.Vector3();
  const b = new THREE.Vector3();
  const Z = new THREE.Vector3(0, 0, 1);
  function update(from: THREE.Vector3, to: THREE.Vector3, time: number) {
    c.points[0].copy(from);
    c.points[1].lerpVectors(from, to, 0.3).add(p.set(0.12, -0.35 + Math.sin(time * 1.3) * 0.03, 0.2));
    c.points[2].lerpVectors(from, to, 0.68).add(p.set(-0.1, -0.12 + Math.cos(time) * 0.03, 0.1));
    c.points[3].copy(to);
    for (let i = 0; i <= SEG; i++) {
      c.getPoint(i / SEG, p);
      c.getTangent(i / SEG, t);
      n.crossVectors(t, Z).normalize();
      b.crossVectors(t, n);
      for (let j = 0; j < RAD; j++) {
        const a = (j / RAD) * Math.PI * 2;
        const cx = Math.cos(a);
        const sx = Math.sin(a);
        const k = i * RAD + j;
        nor.setXYZ(k, n.x * cx + b.x * sx, n.y * cx + b.y * sx, n.z * cx + b.z * sx);
        pos.setXYZ(k, p.x + nor.getX(k) * 0.022, p.y + nor.getY(k) * 0.022, p.z + nor.getZ(k) * 0.022);
      }
    }
    pos.needsUpdate = nor.needsUpdate = true;
  }
  return { mesh, mat, update, dispose: () => { g.dispose(); mat.dispose(); } };
}

export function createWoolScene(canvas: HTMLCanvasElement, options: SceneOptions): WoolScene {
  const host = canvas.parentElement!;
  const small = window.innerWidth < 768;
  const renderer = new THREE.WebGLRenderer({ canvas, alpha: true, antialias: true, powerPreference: "low-power" });
  renderer.setPixelRatio(Math.min(window.devicePixelRatio || 1, small ? 1.75 : 2));
  renderer.outputColorSpace = THREE.SRGBColorSpace;

  const scene = new THREE.Scene();
  const pmrem = new THREE.PMREMGenerator(renderer);
  const env = pmrem.fromScene(new RoomEnvironment(), 0.04);
  scene.environment = env.texture;
  scene.environmentIntensity = 0.5;
  const key = new THREE.DirectionalLight("#fff6ec", 2.5);
  key.position.set(-2.2, 3.2, 3.6);
  const rim = new THREE.DirectionalLight("#e6ccff", 1.2);
  rim.position.set(3, 1.2, -2.4);
  scene.add(key, rim, new THREE.HemisphereLight("#ffffff", "#e9c3dc", 0.7));

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 30);
  camera.position.set(0, 0.12, 5.9 / options.zoom);
  camera.lookAt(0, 0, 0);

  const pivot = new THREE.Group();
  scene.add(pivot);
  let colors = options.colors;
  let piece: Piece = buildPiece(options.piece, colors, small);
  pivot.add(piece.group);

  // Donut and globe lean a little so they are seen from their best side.
  const baseX = options.piece === "donut" ? 0.95 : options.piece === "globo" ? 0.42 : 0.04;
  // The globe starts facing Europe and Africa, like the logo.
  const baseY = options.piece === "globo" ? -0.2 : options.piece === "osito" || options.piece === "conejo" ? -0.28 : 0;

  // Soft contact shadow.
  const sc = document.createElement("canvas");
  sc.width = sc.height = 128;
  const sx = sc.getContext("2d")!;
  const grad = sx.createRadialGradient(64, 64, 4, 64, 64, 62);
  grad.addColorStop(0, "rgba(74,30,62,.42)");
  grad.addColorStop(0.55, "rgba(74,30,62,.13)");
  grad.addColorStop(1, "rgba(74,30,62,0)");
  sx.fillStyle = grad;
  sx.fillRect(0, 0, 128, 128);
  const shadowTexture = new THREE.CanvasTexture(sc);
  const shadowGeometry = new THREE.PlaneGeometry(2.7, 0.62);
  const shadowMaterial = new THREE.MeshBasicMaterial({ map: shadowTexture, transparent: true, depthWrite: false });
  const shadow = new THREE.Mesh(shadowGeometry, shadowMaterial);
  shadow.position.set(0, -1.2, -0.3);
  scene.add(shadow);

  const hook = buildHook();
  const strand = buildStrand(colors.main);
  scene.add(hook.group, strand.mesh);
  const tipWorld = new THREE.Vector3();
  const strandEnd = new THREE.Vector3(1.9, -1.9, 0.4);

  let external: number | null = null;
  let progress = options.intro && !options.still ? 0 : 1;
  let introStart = 0;
  let turn = 0;
  let velocity = 0;
  let dragging = false;
  let lastX = 0;
  let px = 0;
  let py = 0;
  let tx = 0;
  let ty = 0;
  let toolFade = progress < 1 ? 1 : 0;
  let raf = 0;
  let visible = false;
  let last = 0;
  let disposed = false;
  // Slow phones: first fewer pixels, then no idle movement (it still reacts to scroll, drag and colour).
  let slow = 0;
  let level = 0;
  let calm = false;

  function placeTools(time: number) {
    const show = toolFade > 0.01 && options.piece !== "ovillo";
    hook.group.visible = strand.mesh.visible = show;
    if (!show) return;
    tipWorld.copy(piece.tip).applyMatrix4(piece.group.matrixWorld);
    // The hook works at the front: follow the round's height and width, not its far side.
    const out = Math.min(1.05, Math.hypot(tipWorld.x, tipWorld.z));
    const wob = options.still ? 0 : time * 9;
    tipWorld.set(out * 0.72 + Math.sin(wob) * 0.035, tipWorld.y + Math.cos(wob) * 0.03, out * 0.72 + 0.05);
    hook.group.position.copy(tipWorld);
    hook.group.position.x += (1 - toolFade) * 1.6;
    hook.group.position.y += (1 - toolFade) * 1.2;
    hook.group.rotation.set(0.35, 0, -0.85 + Math.sin(wob) * 0.05);
    strand.update(hook.group.position, strandEnd, time);
  }

  function frame(now: number) {
    raf = 0;
    if (disposed) return;
    const time = now / 1000;
    const real = last ? time - last : 0.016;
    const dt = Math.min(0.05, real);
    slow = real > 0.045 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 14 && level < 2) {
      slow = 0;
      level++;
      if (level === 1) renderer.setPixelRatio(1);
      else calm = true;
      resize();
    }
    last = time;

    let target = 1;
    if (external !== null) target = external;
    else if (options.intro && !options.still) {
      introStart ||= now;
      target = ease(Math.min(1, (now - introStart) / INTRO_MS));
    }
    if (external !== null && !options.still) {
      const next = progress + (target - progress) * Math.min(1, dt * 7);
      progress = Math.abs(next - target) < 0.0015 ? target : next;
    } else progress = target;
    piece.setProgress(progress);
    const wantTools = progress > 0.002 && progress < 1 ? 1 : 0;
    toolFade = options.still ? wantTools : toolFade + (wantTools - toolFade) * Math.min(1, dt * 6);

    if (!options.still) {
      if (!dragging) {
        turn += velocity * dt;
        velocity *= Math.pow(0.05, dt);
        if (options.spin) turn += dt * (progress < 1 ? 0.75 : 0.2);
        else turn += -turn * Math.min(1, dt * 1.2);
      }
      px += (tx - px) * Math.min(1, dt * 4);
      py += (ty - py) * Math.min(1, dt * 4);
    }
    const sway = options.still || options.spin ? 0 : Math.sin(time * 0.7) * 0.16;
    pivot.rotation.set(baseX + py * 0.16, baseY + turn + sway + px * 0.3, 0);
    pivot.position.y = options.still ? 0 : Math.sin(time * 1.1) * 0.018;
    pivot.updateMatrixWorld(true);
    placeTools(time);
    shadowMaterial.opacity = 0.35 + 0.65 * progress;
    renderer.render(scene, camera);
    // Calm mode keeps going only while something is actually changing.
    const busy = dragging || progress !== target || toolFade > 0.02 || Math.abs(velocity) > 0.05;
    if (visible && !options.still && (!calm || busy)) schedule();
    else last = 0;
  }
  const schedule = () => { if (!raf && !disposed) raf = requestAnimationFrame(frame); };

  function resize() {
    const w = host.clientWidth;
    const h = host.clientHeight;
    if (!w || !h) return;
    renderer.setSize(w, h, false);
    camera.aspect = w / h;
    // Keep the whole piece in view on narrow canvases.
    camera.position.z = (5.9 / options.zoom) * Math.max(1, 1 / camera.aspect);
    camera.updateProjectionMatrix();
    schedule();
  }
  const ro = new ResizeObserver(resize);
  ro.observe(host);
  const io = new IntersectionObserver(([e]) => { visible = e.isIntersecting; last = 0; if (visible) schedule(); }, { rootMargin: "80px" });
  io.observe(canvas);

  const onMove = (e: PointerEvent) => {
    if (calm && dragging) schedule();
    tx = (e.clientX / window.innerWidth) * 2 - 1;
    ty = (e.clientY / window.innerHeight) * 2 - 1;
    if (!dragging) return;
    const d = (e.clientX - lastX) * 0.009;
    lastX = e.clientX;
    turn += d;
    velocity = d / 0.016;
  };
  const onDown = (e: PointerEvent) => { dragging = true; lastX = e.clientX; velocity = 0; canvas.style.cursor = "grabbing"; };
  const onUp = () => { dragging = false; velocity = THREE.MathUtils.clamp(velocity, -6, 6); canvas.style.cursor = ""; };
  if (!options.still) {
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerdown", onDown);
  }
  resize();
  options.onReady?.();

  return {
    setColors(c) {
      if (c.main === colors.main && c.accent === colors.accent) return;
      colors = c;
      const old = piece;
      piece = buildPiece(options.piece, colors, small);
      piece.setProgress(progress);
      pivot.remove(old.group);
      pivot.add(piece.group);
      old.dispose();
      strand.mat.color.set(c.main);
      schedule();
    },
    setProgress(t) { external = t; schedule(); },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerdown", onDown);
      piece.dispose();
      hook.dispose();
      strand.dispose();
      shadowGeometry.dispose();
      shadowMaterial.dispose();
      shadowTexture.dispose();
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.forceContextLoss();
    },
  };
}
