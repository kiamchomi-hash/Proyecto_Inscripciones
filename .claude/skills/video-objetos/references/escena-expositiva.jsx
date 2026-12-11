// Ejemplo adaptable de references/receta-3d-expositivo.md: celular grafito, lista con un ítem que falla
// e insignia con un bicho extruido. Probado con remotion 4.0.481, three 0.170 y @react-three/fiber 8.17.
// Es una entrada de Remotion completa (registerRoot): se copia al proyecto de video y se adapta.
import React, { useLayoutEffect } from "react";
import { AbsoluteFill, Composition, interpolate, registerRoot, spring, useCurrentFrame, useVideoConfig } from "remotion";
import { ThreeCanvas } from "@remotion/three";
import { useThree } from "@react-three/fiber";
import * as THREE from "three";
import { RoomEnvironment } from "three/examples/jsm/environments/RoomEnvironment.js";

// Entradas: lo que se cambia para otra pieza.
const FILAS = [true, true, false, true, true]; // false = el ítem que falla
const INICIO = 0.9, PASO = 0.32; // segundos
const T_FALLA = INICIO + FILAS.indexOf(false) * PASO; // la insignia y la X salen de acá
const COLOR = { grafito: "#575b64", pantalla: "#0b141a", fila: "#1b2c36", filaFalla: "#4a2233", ok: "#d6fc79", falla: "#ff6b8a", tinta: "#101d30" };

const rect = (w, h, r) => {
  const s = new THREE.Shape(), x = -w / 2, y = -h / 2;
  s.moveTo(x + r, y);
  s.lineTo(x + w - r, y); s.quadraticCurveTo(x + w, y, x + w, y + r);
  s.lineTo(x + w, y + h - r); s.quadraticCurveTo(x + w, y + h, x + w - r, y + h);
  s.lineTo(x + r, y + h); s.quadraticCurveTo(x, y + h, x, y + h - r);
  s.lineTo(x, y + r); s.quadraticCurveTo(x, y, x + r, y);
  return s;
};
const ovalo = (rx, ry) => new THREE.Shape().absellipse(0, 0, rx, ry, 0, Math.PI * 2);

// Pieza extruida y biselada: de z - d/2 a z + d/2.
function Solido({ forma, d, bisel, color, metal = 0.05, rugoso = 0.4, brillo = 0, ...props }) {
  const geo = React.useMemo(() => {
    const g = new THREE.ExtrudeGeometry(forma, { depth: d - 2 * bisel, bevelThickness: bisel, bevelSize: bisel, bevelOffset: -bisel, bevelSegments: 4, curveSegments: 48 });
    g.translate(0, 0, -(d - 2 * bisel) / 2);
    return g;
  }, [forma, d, bisel]);
  return (
    <mesh geometry={geo} castShadow receiveShadow {...props}>
      <meshStandardMaterial color={color} metalness={metal} roughness={rugoso} emissive={color} emissiveIntensity={brillo} />
    </mesh>
  );
}

// Sin entorno, un material metálico se ve negro.
function Entorno() {
  const { gl, scene } = useThree();
  useLayoutEffect(() => {
    const pm = new THREE.PMREMGenerator(gl);
    const rt = pm.fromScene(new RoomEnvironment(), 0.04);
    scene.environment = rt.texture;
    scene.environmentIntensity = 0.5;
    return () => { rt.dispose(); pm.dispose(); };
  }, [gl, scene]);
  return null;
}

function Barra({ x, y, z, largo, giro, color }) {
  return <Solido forma={rect(largo, 0.07, 0.034)} d={0.04} bisel={0.01} color={color} position={[x, y, z]} rotation={[0, 0, giro]} />;
}

function Celular({ t }) {
  return (
    <group rotation={[0.04, 0.33, 0.04]} position={[-0.32, 0, 0]}>
      <Solido forma={rect(2.3, 4.1, 0.38)} d={0.3} bisel={0.07} color={COLOR.grafito} metal={0.75} rugoso={0.3} />
      <Solido forma={rect(2.14, 3.94, 0.31)} d={0.04} bisel={0.01} color="#05070a" rugoso={0.15} position={[0, 0, 0.16]} />
      <Solido forma={rect(2.04, 3.84, 0.27)} d={0.02} bisel={0.005} color={COLOR.pantalla} rugoso={0.6} brillo={0.4} position={[0, 0, 0.185]} />
      <Solido forma={rect(0.7, 0.18, 0.09)} d={0.03} bisel={0.01} color="#000000" position={[0, 1.7, 0.21]} />
      {[0.85, 0.35].map((y) => (
        <Solido key={y} forma={rect(0.12, 0.38, 0.05)} d={0.12} bisel={0.03} color={COLOR.grafito} metal={0.8} position={[-1.19, y, 0]} />
      ))}
      {FILAS.map((ok, i) => {
        const p = interpolate(t, [INICIO + i * PASO, INICIO + i * PASO + 0.15], [0, 1], { extrapolateLeft: "clamp", extrapolateRight: "clamp" });
        const y = 1.14 - i * 0.6;
        const color = ok ? COLOR.ok : COLOR.falla;
        return (
          <group key={i} position={[0, y, 0.22]}>
            <Solido forma={rect(1.82, 0.48, 0.13)} d={0.04} bisel={0.01} color={!ok && p > 0 ? COLOR.filaFalla : COLOR.fila} brillo={0.35} />
            <Solido forma={rect(i % 2 ? 0.9 : 0.68, 0.11, 0.055)} d={0.02} bisel={0.005} color="#8199a8" position={[i % 2 ? -0.32 : -0.43, 0, 0.04]} />
            {p > 0 && (
              <group position={[0.63, 0, 0.06]} scale={p}>
                <Solido forma={ovalo(0.18, 0.18)} d={0.07} bisel={0.02} color={color} brillo={0.25} />
                {ok ? (
                  <>
                    <Barra x={-0.055} y={-0.025} z={0.05} largo={0.12} giro={-0.72} color={COLOR.tinta} />
                    <Barra x={0.035} y={0} z={0.05} largo={0.2} giro={0.82} color={COLOR.tinta} />
                  </>
                ) : (
                  <>
                    <Barra x={0} y={0} z={0.05} largo={0.2} giro={0.78} color={COLOR.tinta} />
                    <Barra x={0} y={0} z={0.05} largo={0.2} giro={-0.78} color={COLOR.tinta} />
                  </>
                )}
              </group>
            )}
          </group>
        );
      })}
    </group>
  );
}

const PATAS = [
  [[0.12, 0.07, 0], [0.24, 0.11, 0.03], [0.3, 0.22, 0]],
  [[0.14, -0.05, 0], [0.27, -0.05, 0.03], [0.34, -0.05, 0]],
  [[0.12, -0.16, 0], [0.24, -0.22, 0.03], [0.29, -0.32, 0]],
  [[0.05, 0.22, 0], [0.08, 0.31, 0.03], [0.16, 0.36, 0]], // antena
];

function Insignia({ escala }) {
  return (
    <group position={[1.32, -0.35, 0.85]} rotation={[0.1, -0.35, -0.07]} scale={escala}>
      <Solido forma={ovalo(0.56, 0.56)} d={0.24} bisel={0.07} color={COLOR.ok} rugoso={0.35} />
      <mesh position={[0, 0, 0.13]} castShadow>
        <torusGeometry args={[0.47, 0.025, 16, 96]} />
        <meshStandardMaterial color="#b5dd55" roughness={0.3} />
      </mesh>
      <group position={[0, 0, 0.17]}>
        <Solido forma={ovalo(0.17, 0.22)} d={0.11} bisel={0.045} color={COLOR.tinta} metal={0.2} rugoso={0.25} position={[0, -0.08, 0]} />
        <Solido forma={ovalo(0.12, 0.1)} d={0.11} bisel={0.045} color={COLOR.tinta} metal={0.2} rugoso={0.25} position={[0, 0.18, 0]} />
        {[-1, 1].map((lado) =>
          PATAS.map((puntos, i) => (
            <mesh key={`${lado}-${i}`} castShadow>
              <tubeGeometry args={[new THREE.QuadraticBezierCurve3(...puntos.map(([x, y, z]) => new THREE.Vector3(lado * x, y, z))), 20, 0.032, 12]} />
              <meshStandardMaterial color={COLOR.tinta} roughness={0.3} metalness={0.2} />
            </mesh>
          )),
        )}
      </group>
    </group>
  );
}

function Escena() {
  const frame = useCurrentFrame();
  const { fps, width, height } = useVideoConfig();
  const t = frame / fps;
  const entra = spring({ frame, fps, config: { damping: 200 } });
  const golpe = spring({ frame: frame - Math.round(T_FALLA * fps), fps, config: { damping: 11, stiffness: 160 } });
  return (
    <AbsoluteFill style={{ background: "radial-gradient(circle at 50% 55%, #14505a, #061a22 70%)" }}>
      <ThreeCanvas width={width} height={height} dpr={2} shadows="soft" gl={{ antialias: true, alpha: true }} camera={{ fov: 24, position: [0, 0, 17] }}>
        <Entorno />
        <ambientLight intensity={0.2} />
        <directionalLight position={[-4, 5, 7]} intensity={1.8} castShadow shadow-mapSize={[2048, 2048]} shadow-bias={-0.0005} shadow-normalBias={0.02}
          shadow-camera-left={-4} shadow-camera-right={4} shadow-camera-top={4} shadow-camera-bottom={-4} />
        <directionalLight position={[5, 2, -2]} intensity={1.4} color="#7f9bff" />
        <mesh position={[0, 0, -0.9]} receiveShadow>
          <planeGeometry args={[30, 30]} />
          <shadowMaterial opacity={0.45} />
        </mesh>
        <group position={[0, -0.5 - (1 - entra) * 0.6 + Math.sin((t * Math.PI * 2) / 2.6) * 0.04, 0]}>
          <Celular t={t} />
          {t >= T_FALLA && <Insignia escala={golpe} />}
        </group>
      </ThreeCanvas>
    </AbsoluteFill>
  );
}

registerRoot(() => <Composition id="expositivo" component={Escena} width={1080} height={1920} fps={30} durationInFrames={132} />);
