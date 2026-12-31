import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";
import { buildPiece, type Colors, type Piece } from "@/lib/wool/crochet";
import type { PieceKey } from "@/lib/wool/colors";
import type { Design } from "@/lib/wool/design";
import { designRecipe, type WorkedFor } from "@/lib/wool/design-recipe";

export type SceneOptions = {
  piece: PieceKey;
  colors: Colors;
  /** A piece written by the agent, instead of one of ours. */
  design?: Design;
  /** With the rounds of its pattern instead of the engine's own. */
  worked?: WorkedFor;
  /** No movement at all (reduced motion). */
  still: boolean;
  /** Full turns (globe) instead of a gentle sway (characters). */
  spin: boolean;
  /** Slight framing changes: 1 fills the canvas. */
  zoom: number;
  /** How much is worked when it first shows. */
  start: number;
  /** The yarn winds into balls as the piece comes undone; "center" gathers them where the piece was. */
  ball?: "side" | "center";
  onReady?: () => void;
  /** Stitches on the piece right now, and the turn in radians: for the counter and the side scroller. */
  onFrame?: (stitches: number, turn: number) => void;
};

export type WoolScene = {
  setColors: (c: Colors) => void;
  /** Another version of the piece, already finished. */
  setDesign: (d: Design) => void;
  /** A picture of it as it is now, looking at the front. */
  picture: () => string;
  /** Drives how much is worked from outside (scroll). */
  setProgress: (t: number) => void;
  /** Works it again from the first stitch. */
  knit: () => void;
  /** Turns the piece by hand. */
  turnBy: (radians: number) => void;
  dispose: () => void;
};

const KNIT_MS = 2400;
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
  if (options.design) {
    // The parts throw a soft shadow on each other: it reads as one stuffed piece.
    scene.environmentIntensity = 0.42;
    key.intensity = 2.1;
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFShadowMap;
    key.castShadow = true;
    key.shadow.mapSize.setScalar(1024);
    key.shadow.radius = 5;
    key.shadow.bias = -0.0006;
    key.shadow.normalBias = 0.03;
    Object.assign(key.shadow.camera, { left: -1.7, right: 1.7, top: 1.7, bottom: -1.7, near: 1, far: 9 });
  }
  scene.add(key, rim, new THREE.HemisphereLight("#ffffff", "#e9c3dc", 0.7));

  const camera = new THREE.PerspectiveCamera(28, 1, 0.1, 30);
  camera.position.set(0, 0.12, 5.9 / options.zoom);
  camera.lookAt(0, 0, 0);

  const pivot = new THREE.Group();
  scene.add(pivot);
  let colors = options.colors;
  const build = (d = options.design) => {
    const p = buildPiece(options.piece, colors, small, d && designRecipe(d, options.worked));
    if (d) p.group.traverse((o) => { o.castShadow = o.receiveShadow = true; });
    return p;
  };
  let piece: Piece = build();
  pivot.add(piece.group);

  // Donut and globe lean a little so they are seen from their best side.
  const baseX = options.design ? 0.1 : options.piece === "donut" ? 0.95 : options.piece === "globo" ? 0.36 : 0.04;
  // The globe starts facing home: Spain, with Africa below and America coming round.
  const homeY = () => (options.design ? (options.design.view * Math.PI) / 180 : options.piece === "globo" ? 0.1 : options.piece === "osito" || options.piece === "conejo" ? -0.28 : 0);
  let baseY = homeY();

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
  shadow.position.set(0, piece.floor, -0.3);
  scene.add(shadow);

  const hook = buildHook();
  const strand = buildStrand(colors.main);
  scene.add(hook.group, strand.mesh);
  const tipWorld = new THREE.Vector3();
  const strandEnd = new THREE.Vector3(1.9, -1.9, 0.4);

  // The yarn that comes off the piece: one ball per colour, wound as it is undone.
  let balls: { piece: Piece; share: number }[] = [];
  function makeBalls() {
    balls.forEach((b) => { scene.remove(b.piece.group); b.piece.dispose(); });
    balls = options.ball
      ? [{ c: colors.main, share: 0.62 }, { c: colors.accent, share: 0.4 }].map(({ c, share }) => {
          const p = buildPiece("ovillo", { main: c, accent: c }, small);
          p.group.visible = false;
          scene.add(p.group);
          return { piece: p, share };
        })
      : [];
  }
  makeBalls();

  let target = options.start;
  let progress = options.start;
  let knitFrom = 0;
  let turn = 0;
  let velocity = 0;
  let tilt = 0;
  let dragging = false;
  let moved = 0;
  let lastX = 0;
  let lastY = 0;
  let px = 0;
  let py = 0;
  let tx = 0;
  let ty = 0;
  let hookFade = 0;
  let wound = 0;
  let raf = 0;
  let visible = false;
  let last = 0;
  let clock = 0;
  let disposed = false;
  let over = false;
  // Slow phones: first fewer pixels, then no idle movement (it still reacts to scroll, drag and colour).
  let slow = 0;
  let level = 0;
  let calm = false;

  const ray = new THREE.Raycaster();
  const pointer = new THREE.Vector2();
  const poke = new THREE.Vector3(9, 9, 9);
  const body = new THREE.Sphere(new THREE.Vector3(), options.piece === "globo" ? 1.08 : 0.85);
  /** Where the pointer touches the wool: a sphere is close enough to every piece. */
  function aim(e: PointerEvent) {
    const r = canvas.getBoundingClientRect();
    pointer.set(((e.clientX - r.left) / r.width) * 2 - 1, -((e.clientY - r.top) / r.height) * 2 + 1);
    ray.setFromCamera(pointer, camera);
    if (!ray.ray.intersectSphere(body, poke)) {
      ray.ray.closestPointToPoint(body.center, poke);
      if (poke.length() > 1.25) return false;
    }
    return true;
  }

  const smooth = THREE.MathUtils.smoothstep;
  function placeTools(knitting: boolean, dt: number) {
    const undone = 1 - progress;
    const working = progress > 0.002 && undone > 0.002 && options.piece !== "ovillo";
    const wantHook = working && (knitting || !options.ball) ? 1 : 0;
    hookFade = options.still ? wantHook : hookFade + (wantHook - hookFade) * Math.min(1, dt * 6);
    hook.group.visible = working && hookFade > 0.02;

    tipWorld.copy(piece.tip).applyMatrix4(piece.group.matrixWorld);
    // Work at the front: follow the round's height and width, not its far side.
    const out = Math.min(1.05, Math.hypot(tipWorld.x, tipWorld.z));
    const wob = options.still ? 0 : clock * 9;
    tipWorld.set(out * 0.72 + Math.sin(wob) * 0.035 * hookFade, tipWorld.y + Math.cos(wob) * 0.03 * hookFade, out * 0.72 + 0.05);
    piece.touch.uTip.value.copy(tipWorld);
    piece.touch.uLoose.value = working ? 0.9 : 0;
    piece.touch.uTime.value = clock;

    // Balls sit on the floor beside the piece and grow with the yarn they get back.
    const half = Math.tan(THREE.MathUtils.degToRad(camera.fov / 2)) * camera.position.z * camera.aspect;
    const gather = options.ball === "center" ? smooth(undone, 0.72, 1) : 0;
    balls.forEach(({ piece: b, share }, i) => {
      const max = share * (options.ball === "center" ? 1 : 0.62);
      const r = max * Math.cbrt(undone);
      b.group.visible = r > 0.03;
      b.setProgress(Math.max(0.001, r));
      const x0 = (i === 0 ? 1 : -1) * Math.min(1.5, half * (i ? 0.78 : 0.88) - r);
      const x1 = i === 0 ? -0.24 : 0.68;
      b.group.position.set(x0 + (x1 - x0) * gather, (i ? -1.09 : -1.18) + r, i === 0 ? 0.35 : 0.6);
      b.group.rotation.set(wound * 0.7, 0.4 + i, -wound * (i ? -1 : 1));
    });

    if (working && balls.length) strandEnd.copy(balls[0].piece.group.position).add(offset.set(-0.1, balls[0].share * 0.5 * Math.cbrt(undone), 0.1));
    strand.mesh.visible = working && (balls.length > 0 || hookFade > 0.02);
    if (strand.mesh.visible) strand.update(tipWorld, strandEnd, clock);
    if (hook.group.visible) {
      hook.group.position.copy(tipWorld);
      hook.group.position.x += (1 - hookFade) * 1.6;
      hook.group.position.y += (1 - hookFade) * 1.2;
      hook.group.rotation.set(0.35, 0, -0.85 + Math.sin(wob) * 0.05);
    }
  }
  const offset = new THREE.Vector3();

  function frame(now: number) {
    raf = 0;
    if (disposed) return;
    const real = last ? (now - last) / 1000 : 0.016;
    const dt = Math.min(0.05, real);
    last = now;
    clock += dt;
    slow = real > 0.045 && real < 1 ? slow + 1 : Math.max(0, slow - 1);
    if (slow > 14 && level < 2) {
      slow = 0;
      level++;
      if (level === 1) renderer.setPixelRatio(1);
      else calm = true;
      resize();
    }

    const before = progress;
    if (knitFrom) {
      const t = Math.min(1, (now - knitFrom) / KNIT_MS);
      progress = ease(t) * target;
      if (t >= 1) knitFrom = 0;
    } else if (options.still) progress = target;
    else {
      const next = progress + (target - progress) * Math.min(1, dt * 8);
      progress = Math.abs(next - target) < 0.0012 ? target : next;
    }
    const step = progress - before;
    wound -= step * 26;
    piece.setProgress(progress);

    if (!options.still) {
      if (!dragging) {
        turn += velocity * dt;
        velocity *= Math.pow(0.06, dt);
        tilt += -tilt * Math.min(1, dt * 2.2);
        // The yarn being pulled makes the piece go round.
        if (options.spin) turn += dt * 0.2 + step * 5;
        else turn += -turn * Math.min(1, dt * 1.1);
      }
      px += (tx - px) * Math.min(1, dt * 4);
      py += (ty - py) * Math.min(1, dt * 4);
    }
    const sway = options.still || options.spin ? 0 : Math.sin(clock * 0.7) * 0.16;
    pivot.rotation.set(baseX + py * 0.14 + tilt, baseY + turn + sway + px * 0.26, 0);
    pivot.position.y = options.still ? 0 : Math.sin(clock * 1.1) * 0.018;
    pivot.updateMatrixWorld(true);
    placeTools(knitFrom > 0 || target > progress || (step === 0 && !options.ball), dt);

    const t = piece.touch;
    t.uPoke.value.lerp(poke, t.uForce.value < 0.05 ? 1 : Math.min(1, dt * 14));
    t.uForce.value += ((over ? (dragging ? 0.35 : 0.85) : 0) - t.uForce.value) * Math.min(1, dt * 7);
    if (t.uWaveAmp.value > 0.01) {
      t.uWave.value += dt * 1.9;
      t.uWaveAmp.value *= Math.pow(0.22, dt);
    } else t.uWaveAmp.value = 0;

    shadowMaterial.opacity = options.ball === "center" ? 0.8 + 0.2 * progress : 0.35 + 0.65 * progress;
    renderer.render(scene, camera);
    options.onFrame?.(Math.round(progress * piece.stitches), turn);
    // Calm mode keeps going only while something is actually changing.
    const busy = dragging || progress !== target || knitFrom > 0 || Math.abs(velocity) > 0.05 || t.uWaveAmp.value > 0;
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
    tx = (e.clientX / window.innerWidth) * 2 - 1;
    ty = (e.clientY / window.innerHeight) * 2 - 1;
    if (!dragging) return;
    const d = (e.clientX - lastX) * 0.009;
    // A mouse can also tip it; on touch screens vertical movement is the page scrolling.
    if (e.pointerType === "mouse") tilt = THREE.MathUtils.clamp(tilt + (e.clientY - lastY) * 0.006, -0.9, 0.9);
    moved += Math.abs(e.clientX - lastX) + Math.abs(e.clientY - lastY);
    lastX = e.clientX;
    lastY = e.clientY;
    turn += d;
    velocity = d / 0.016;
    if (calm) schedule();
  };
  const onHover = (e: PointerEvent) => { over = aim(e) && e.pointerType === "mouse"; };
  const onLeave = () => { over = false; };
  const onDown = (e: PointerEvent) => { dragging = true; moved = 0; lastX = e.clientX; lastY = e.clientY; velocity = 0; over = aim(e); canvas.style.cursor = "grabbing"; };
  const onUp = (e: PointerEvent) => {
    if (!dragging) return;
    dragging = false;
    velocity = THREE.MathUtils.clamp(velocity, -7, 7);
    canvas.style.cursor = "";
    if (e.pointerType !== "mouse") over = false;
    // A tap, not a drag: a ripple runs through the stitches.
    if (e.type === "pointerup" && moved < 8 && poke.x < 9) {
      piece.touch.uWaveAt.value.copy(poke);
      piece.touch.uWave.value = 0;
      piece.touch.uWaveAmp.value = 1.5;
      if (!options.spin) velocity += pointer.x > 0 ? 3 : -3;
      schedule();
    }
  };
  // Trackpads and mice with a side wheel turn it too.
  const onWheel = (e: WheelEvent) => {
    if (Math.abs(e.deltaX) <= Math.abs(e.deltaY)) return;
    e.preventDefault();
    turn -= e.deltaX * 0.006;
    velocity = -e.deltaX * 0.05;
    schedule();
  };
  if (!options.still) {
    window.addEventListener("pointermove", onMove, { passive: true });
    window.addEventListener("pointerup", onUp);
    window.addEventListener("pointercancel", onUp);
    canvas.addEventListener("pointerdown", onDown);
    canvas.addEventListener("pointermove", onHover, { passive: true });
    canvas.addEventListener("pointerleave", onLeave);
    canvas.addEventListener("wheel", onWheel, { passive: false });
  }
  // First frame now, so the picture under it can go without a blink.
  resize();
  cancelAnimationFrame(raf);
  frame(performance.now());
  options.onReady?.();

  return {
    setColors(c) {
      if (c.main === colors.main && c.accent === colors.accent) return;
      colors = c;
      const old = piece;
      piece = build();
      piece.setProgress(progress);
      piece.touch.uWaveAt.value.set(0, -1, 0.6);
      piece.touch.uWaveAmp.value = options.still ? 0 : 1.1;
      pivot.remove(old.group);
      pivot.add(piece.group);
      old.dispose();
      strand.mat.color.set(c.main);
      makeBalls();
      schedule();
    },
    setDesign(d) {
      options.design = d;
      const old = piece;
      piece = build();
      baseY = homeY();
      shadow.position.y = piece.floor;
      progress = target = 1;
      piece.setProgress(1);
      piece.touch.uWaveAt.value.set(0, -1, 0.6);
      piece.touch.uWaveAmp.value = options.still ? 0 : 1.1;
      pivot.remove(old.group);
      pivot.add(piece.group);
      old.dispose();
      schedule();
    },
    picture() {
      piece.setProgress(1);
      hook.group.visible = strand.mesh.visible = false;
      piece.touch.uForce.value = piece.touch.uLoose.value = piece.touch.uWaveAmp.value = 0;
      pivot.rotation.set(baseX, baseY, 0);
      pivot.position.y = 0;
      renderer.render(scene, camera);
      const url = canvas.toDataURL("image/webp", 0.9);
      piece.setProgress(progress);
      schedule();
      return url;
    },
    setProgress(t) { target = t; if (calm || !visible || options.still) schedule(); },
    knit() { if (options.still) return; progress = 0; knitFrom = performance.now(); schedule(); },
    turnBy(r) { turn += r; velocity = r * 12; schedule(); },
    dispose() {
      disposed = true;
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onMove);
      window.removeEventListener("pointerup", onUp);
      window.removeEventListener("pointercancel", onUp);
      canvas.removeEventListener("pointerdown", onDown);
      canvas.removeEventListener("pointermove", onHover);
      canvas.removeEventListener("pointerleave", onLeave);
      canvas.removeEventListener("wheel", onWheel);
      balls.forEach((b) => b.piece.dispose());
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
