"use client";
import { prefersReducedMotion } from "@/lib/motion";
import { useEffect, useRef } from "react";
import {
  AdditiveBlending,
  AmbientLight,
  BufferAttribute,
  BufferGeometry,
  CanvasTexture,
  Color,
  DirectionalLight,
  ExtrudeGeometry,
  FogExp2,
  Group,
  LineBasicMaterial,
  LineLoop,
  LineSegments,
  Mesh,
  MeshPhysicalMaterial,
  PerspectiveCamera,
  PMREMGenerator,
  PointLight,
  Points,
  PointsMaterial,
  Scene,
  SRGBColorSpace,
  TorusGeometry,
  ACESFilmicToneMapping,
  WebGLRenderer,
  type Material,
} from "three";
import { RoomEnvironment } from "three/addons/environments/RoomEnvironment.js";
import { starPoints, starShape } from "./starGeometry";


function dustTexture() {
  const c = document.createElement("canvas");
  c.width = c.height = 64;
  const g = c.getContext("2d")!;
  const grd = g.createRadialGradient(32, 32, 0, 32, 32, 32);
  grd.addColorStop(0, "rgba(255,240,200,1)");
  grd.addColorStop(0.35, "rgba(230,200,130,0.5)");
  grd.addColorStop(1, "rgba(0,0,0,0)");
  g.fillStyle = grd;
  g.fillRect(0, 0, 64, 64);
  const t = new CanvasTexture(c);
  t.colorSpace = SRGBColorSpace;
  return t;
}

function starLoop(outer: number, inner: number, color: Color, opacity: number) {
  const pts = starPoints(outer, inner);
  const geo = new BufferGeometry();
  geo.setAttribute("position", new BufferAttribute(new Float32Array(pts.flatMap(([x, y]) => [x, y, 0])), 3));
  return new LineLoop(geo, new LineBasicMaterial({ color, transparent: true, opacity, depthWrite: false }));
}

/** Ring with tick marks, like the plate of an astrolabe. */
function astrolabeRing(radius: number, tube: number, ticks: number, material: Material, tickColor: Color) {
  const g = new Group();
  g.add(new Mesh(new TorusGeometry(radius, tube, 12, 160), material));
  const pos: number[] = [];
  for (let i = 0; i < ticks; i++) {
    const a = (i / ticks) * Math.PI * 2;
    const len = i % 6 === 0 ? 0.22 : 0.09;
    pos.push(Math.cos(a) * radius, Math.sin(a) * radius, 0, Math.cos(a) * (radius - len), Math.sin(a) * (radius - len), 0);
  }
  const tg = new BufferGeometry();
  tg.setAttribute("position", new BufferAttribute(new Float32Array(pos), 3));
  g.add(new LineSegments(tg, new LineBasicMaterial({ color: tickColor, transparent: true, opacity: 0.55 })));
  return g;
}

interface Props {
  onReady?: () => void;
  onFail?: () => void;
  className?: string;
}

/**
 * The landing hero's 3D scene: a reflective gold eight-point star held inside
 * slowly turning astrolabe rings, with drifting light-dust and layered girih
 * lattices for depth. Responds to pointer and scroll; pauses off-screen; renders
 * a single still frame when the visitor prefers reduced motion.
 */
export default function HeroScene({ onReady, onFail, className }: Props) {
  const host = useRef<HTMLDivElement>(null);

  useEffect(() => {
    const el = host.current;
    if (!el) return;
    let renderer: WebGLRenderer;
    try {
      renderer = new WebGLRenderer({ antialias: true, alpha: true, powerPreference: "high-performance" });
    } catch {
      onFail?.();
      return;
    }
    const reduced = prefersReducedMotion();
    renderer.setPixelRatio(Math.min(window.devicePixelRatio, 1.75));
    renderer.outputColorSpace = SRGBColorSpace;
    renderer.toneMapping = ACESFilmicToneMapping;
    renderer.toneMappingExposure = 1.05;
    renderer.setClearColor(0x000000, 0);
    el.appendChild(renderer.domElement);
    renderer.domElement.setAttribute("aria-hidden", "true");

    // Follow the active palette's deep tones.
    const css = getComputedStyle(document.documentElement);
    const tone = (name: string, fallback: string) => new Color(css.getPropertyValue(name).trim() || fallback);
    const deep = tone("--hero-950", "#050f0b");
    const rimTone = tone("--hero-600", "#1c5541");
    const innerTone = tone("--hero-800", "#0e2a20");
    const GOLD = tone("--glow", "#c9a961");
    const glowLight = tone("--glow-light", "#f3e2b3");

    const scene = new Scene();
    scene.fog = new FogExp2(deep, 0.055);
    const pmrem = new PMREMGenerator(renderer);
    const env = pmrem.fromScene(new RoomEnvironment(), 0.04).texture;
    scene.environment = env;

    const camera = new PerspectiveCamera(40, 1, 0.1, 100);
    camera.position.set(0, 0, reduced ? 10 : 15);

    // Lights
    scene.add(new AmbientLight(0xffffff, 0.15));
    const key = new DirectionalLight(0xffe2a8, 2.4);
    key.position.set(4, 5, 6);
    scene.add(key);
    const rim = new PointLight(rimTone.clone().multiplyScalar(1.6), 40, 30);
    rim.position.set(-5, -2, -3);
    scene.add(rim);
    const orbiter = new PointLight(0xfff1cc, 22, 14);
    scene.add(orbiter);

    // Central star
    const gold = new MeshPhysicalMaterial({ color: GOLD, metalness: 1, roughness: 0.26, clearcoat: 0.6, clearcoatRoughness: 0.2, envMapIntensity: 1.3 });
    const centre = new Group();
    const starGeo = new ExtrudeGeometry(starShape(1.55, 1.12, 0.42), { depth: 0.22, bevelEnabled: true, bevelThickness: 0.08, bevelSize: 0.06, bevelSegments: 4, curveSegments: 48 });
    starGeo.center();
    const star = new Mesh(starGeo, gold);
    centre.add(star);
    const innerGeo = new ExtrudeGeometry(starShape(0.95, 0.68, 0.26), { depth: 0.1, bevelEnabled: true, bevelThickness: 0.04, bevelSize: 0.03, bevelSegments: 3, curveSegments: 32 });
    innerGeo.center();
    const innerStar = new Mesh(innerGeo, new MeshPhysicalMaterial({ color: innerTone, metalness: 0.6, roughness: 0.35, clearcoat: 1, envMapIntensity: 0.8 }));
    innerStar.position.z = 0.22;
    innerStar.rotation.z = Math.PI / 8;
    centre.add(innerStar);
    centre.position.z = -1.6;
    scene.add(centre);

    // Astrolabe rings
    const ringMat = new MeshPhysicalMaterial({ color: GOLD, metalness: 1, roughness: 0.35, envMapIntensity: 1 });
    const rings = [astrolabeRing(2.35, 0.018, 72, ringMat, GOLD), astrolabeRing(2.85, 0.012, 96, ringMat, GOLD), astrolabeRing(3.4, 0.01, 120, ringMat, GOLD)];
    rings[0].rotation.x = 1.15;
    rings[1].rotation.y = 0.9;
    rings[2].rotation.x = -0.5;
    rings[2].rotation.y = 0.4;
    rings.forEach((r) => {
      r.position.z = -1.6;
      scene.add(r);
    });

    // Lattice layers for depth
    const lattices = new Group();
    for (let i = 0; i < 6; i++) {
      const loop = starLoop(4 + i * 1.6, 2.9 + i * 1.15, GOLD, 0.18 - i * 0.022);
      loop.position.z = -3 - i * 2.2;
      loop.rotation.z = (i * Math.PI) / 16;
      lattices.add(loop);
    }
    scene.add(lattices);

    // Light dust
    const COUNT = reduced ? 400 : 1400;
    const positions = new Float32Array(COUNT * 3);
    const speeds = new Float32Array(COUNT);
    for (let i = 0; i < COUNT; i++) {
      positions[i * 3] = (Math.random() - 0.5) * 22;
      positions[i * 3 + 1] = (Math.random() - 0.5) * 14;
      positions[i * 3 + 2] = (Math.random() - 0.5) * 16 - 2;
      speeds[i] = 0.08 + Math.random() * 0.25;
    }
    const dustGeo = new BufferGeometry();
    dustGeo.setAttribute("position", new BufferAttribute(positions, 3));
    const dustTex = dustTexture();
    const dust = new Points(dustGeo, new PointsMaterial({ size: 0.09, map: dustTex, transparent: true, depthWrite: false, blending: AdditiveBlending, color: glowLight, opacity: 0.85 }));
    scene.add(dust);

    // Sizing
    const resize = () => {
      const w = el.clientWidth || window.innerWidth;
      const h = el.clientHeight || window.innerHeight;
      renderer.setSize(w, h, false);
      renderer.domElement.style.width = "100%";
      renderer.domElement.style.height = "100%";
      camera.aspect = w / h;
      // Wider lens on narrow screens keeps the rings in frame.
      camera.fov = w < 640 ? 58 : 40;
      camera.updateProjectionMatrix();
    };
    resize();
    const ro = new ResizeObserver(resize);
    ro.observe(el);

    // Input
    const pointer = { x: 0, y: 0, tx: 0, ty: 0 };
    const onPointer = (e: PointerEvent) => {
      pointer.tx = e.clientX / window.innerWidth - 0.5;
      pointer.ty = e.clientY / window.innerHeight - 0.5;
    };
    window.addEventListener("pointermove", onPointer, { passive: true });

    let visible = true;
    const io = new IntersectionObserver(([e]) => {
      visible = e.isIntersecting;
      if (visible && !reduced) loop();
    });
    io.observe(el);

    const start = performance.now();
    let last = start;
    let raf = 0;
    let readyFired = false;
    const ease = (t: number) => 1 - Math.pow(1 - Math.min(1, Math.max(0, t)), 3);

    const frame = (now: number) => {
      const t = (now - start) / 1000;
      const dt = Math.min(0.05, (now - last) / 1000);
      last = now;
      const intro = reduced ? 1 : ease((t - 0.6) / 3.2);
      const scroll = Math.min(1, window.scrollY / window.innerHeight);

      pointer.x += (pointer.tx - pointer.x) * 0.05;
      pointer.y += (pointer.ty - pointer.y) * 0.05;

      camera.position.z = 15 - 5 * intro + scroll * 3;
      camera.position.x = pointer.x * 1.2;
      camera.position.y = -pointer.y * 0.8 + scroll * 1.5;
      camera.lookAt(0, scroll * 0.6, 0);

      const s = 0.55 + 0.45 * intro;
      centre.scale.setScalar(s);
      centre.rotation.y = Math.sin(t * 0.35) * 0.45 + pointer.x * 0.6 + scroll * 1.8;
      centre.rotation.x = Math.cos(t * 0.27) * 0.18 - pointer.y * 0.4;
      star.rotation.z = t * 0.12;
      innerStar.rotation.z = Math.PI / 8 - t * 0.2;

      rings[0].rotation.z = t * 0.18;
      rings[1].rotation.z = -t * 0.12;
      rings[2].rotation.z = t * 0.07;
      rings.forEach((r, i) => r.scale.setScalar(0.4 + 0.6 * ease((t - 0.9 - i * 0.25) / 2.4)));

      lattices.rotation.z = t * 0.015;
      lattices.children.forEach((c, i) => (c.rotation.z = (i * Math.PI) / 16 + t * 0.01 * (i % 2 ? -1 : 1)));

      orbiter.position.set(Math.cos(t * 0.6) * 4, Math.sin(t * 0.4) * 2.5, 3 + Math.sin(t * 0.3));

      if (!reduced) {
        const p = dustGeo.attributes.position as BufferAttribute;
        for (let i = 0; i < COUNT; i++) {
          let y = p.getY(i) + speeds[i] * dt;
          if (y > 7) y = -7;
          p.setY(i, y);
          p.setX(i, p.getX(i) + Math.sin(t * 0.3 + i) * 0.0015);
        }
        p.needsUpdate = true;
      }

      renderer.render(scene, camera);
      if (!readyFired) {
        readyFired = true;
        onReady?.();
      }
    };

    const loop = () => {
      cancelAnimationFrame(raf);
      const tick = (now: number) => {
        if (!visible || document.hidden) return;
        frame(now);
        raf = requestAnimationFrame(tick);
      };
      raf = requestAnimationFrame(tick);
    };
    const onVis = () => !document.hidden && visible && !reduced && loop();
    document.addEventListener("visibilitychange", onVis);

    if (reduced) frame(performance.now());
    else loop();

    return () => {
      cancelAnimationFrame(raf);
      ro.disconnect();
      io.disconnect();
      window.removeEventListener("pointermove", onPointer);
      document.removeEventListener("visibilitychange", onVis);
      scene.traverse((o) => {
        const m = o as Mesh;
        m.geometry?.dispose();
        const mat = m.material as Material | Material[] | undefined;
        if (Array.isArray(mat)) mat.forEach((x) => x.dispose());
        else mat?.dispose();
      });
      dustTex.dispose();
      env.dispose();
      pmrem.dispose();
      renderer.dispose();
      renderer.domElement.remove();
    };
    // The scene is built once; callbacks are read at call time.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, []);

  return <div ref={host} className={className} />;
}
