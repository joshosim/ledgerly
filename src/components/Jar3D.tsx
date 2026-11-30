import { Suspense, useLayoutEffect, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer, ContactShadows, Float, OrbitControls, RoundedBox } from '@react-three/drei'
import * as THREE from 'three'

export type ContainerStyle = 'jar' | 'chest' | 'safe' | 'piggy'

/** Where coins may sit inside a container: floor height, usable height and the (rx, rz) of the cavity at height y. */
interface Cavity { floorY: number; height: number; radiusAt: (y: number) => [number, number]; tilt: number }

const CAVITY: Record<ContainerStyle, Cavity> = {
  jar: { floorY: -0.8, height: 1.25, tilt: 0.05, radiusAt: () => [0.43, 0.43] },
  chest: { floorY: -0.76, height: 0.62, tilt: 0.26, radiusAt: () => [0.72, 0.42] },
  safe: { floorY: -0.76, height: 0.9, tilt: 0.26, radiusAt: () => [0.66, 0.42] },
  piggy: { floorY: -0.42, height: 0.85, tilt: 0.3, radiusAt: y => { const t = y / 0.62; const r = Math.sqrt(Math.max(0, 1 - t * t)); return [0.85 * r, 0.6 * r] } },
}
const FLOOR: Record<ContainerStyle, number> = { jar: -0.88, chest: -0.82, safe: -0.82, piggy: -0.72 }

const COIN_R = 0.15, COIN_T = 0.042
const hash = (n: number) => { const x = Math.sin(n * 127.1 + 311.7) * 43758.5453; return x - Math.floor(x) }

interface Slot { x: number; y: number; z: number; tx: number; tz: number; ry: number }
function buildSlots(c: Cavity, cap = 260): Slot[] {
  const out: Slot[] = []
  let layer = 0
  for (let y = c.floorY + 0.03; y < c.floorY + c.height && out.length < cap; y += COIN_T * 1.5, layer++) {
    const [rx, rz] = c.radiusAt(y)
    const ax = rx - COIN_R * 0.8, az = rz - COIN_R * 0.8
    if (ax <= 0.05 || az <= 0.05) continue
    const n = Math.max(1, Math.floor((rx * rz) / (COIN_R * COIN_R) * 0.9))
    for (let k = 0; k < n && out.length < cap; k++) {
      const i = out.length, rr = Math.sqrt((k + 0.5) / n), th = k * 2.399963 + layer * 0.9
      out.push({ x: Math.cos(th) * rr * ax, y: y + hash(i) * 0.012, z: Math.sin(th) * rr * az, tx: (hash(i + 7) - 0.5) * c.tilt, tz: (hash(i + 13) - 0.5) * c.tilt, ry: hash(i + 3) * Math.PI * 2 })
    }
  }
  return out
}

/** Embossed gold coin face with a naira sign, generated on a canvas — no image files, works offline. */
function useCoinTextures() {
  return useMemo(() => {
    const draw = (bump: boolean) => {
      const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d')!
      if (bump) { g.fillStyle = '#404040'; g.fillRect(0, 0, 256, 256) }
      else { const gr = g.createRadialGradient(100, 90, 10, 128, 128, 140); gr.addColorStop(0, '#fff1b8'); gr.addColorStop(.55, '#e8b64a'); gr.addColorStop(1, '#b8801f'); g.fillStyle = gr; g.fillRect(0, 0, 256, 256) }
      g.lineWidth = 9; g.strokeStyle = bump ? '#ffffff' : '#fff0b0'; g.beginPath(); g.arc(128, 128, 112, 0, Math.PI * 2); g.stroke()
      g.lineWidth = 3; g.strokeStyle = bump ? '#a0a0a0' : '#c58d28'; g.beginPath(); g.arc(128, 128, 96, 0, Math.PI * 2); g.stroke()
      g.fillStyle = bump ? '#ffffff' : '#fff3c4'; g.font = 'bold 130px -apple-system, Helvetica, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₦', 128, 138)
      const t = new THREE.CanvasTexture(c); t.anisotropy = 4; t.colorSpace = bump ? THREE.NoColorSpace : THREE.SRGBColorSpace; return t
    }
    return { map: draw(false), bump: draw(true) }
  }, [])
}

function Coins({ slots, fill }: { slots: Slot[]; fill: number }) {
  const mesh = useRef<THREE.InstancedMesh>(null)
  const cur = useRef(0)              // starts empty so coins pour in when the box appears
  const dirty = useRef(true)
  const dummy = useMemo(() => new THREE.Object3D(), [])
  const { map, bump } = useCoinTextures()
  const total = slots.length

  useLayoutEffect(() => {
    const m = mesh.current; if (!m) return
    const tints = [new THREE.Color(1, 1, 1), new THREE.Color(1, 0.94, 0.82), new THREE.Color(0.96, 0.86, 0.7)]
    for (let i = 0; i < total; i++) m.setColorAt(i, tints[Math.floor(hash(i + 31) * 3)])
    if (m.instanceColor) m.instanceColor.needsUpdate = true
    dirty.current = true
  }, [total])

  useFrame((_, dt) => {
    const m = mesh.current; if (!m) return
    const diff = fill - cur.current
    if (Math.abs(diff) < 0.0004 && !dirty.current) return
    dirty.current = false
    cur.current = Math.abs(diff) < 0.0004 ? fill : cur.current + diff * Math.min(1, dt * 2.6)
    const level = cur.current * total
    for (let i = 0; i < total; i++) {
      const s = THREE.MathUtils.clamp(level - i, 0, 1), sl = slots[i]
      const drop = (1 - s) * 0.95                      // new coins fall in from above; withdrawn coins lift out
      dummy.position.set(sl.x, sl.y + drop, sl.z)
      dummy.rotation.set(sl.tx + (1 - s) * 3.2, sl.ry + (1 - s) * 5, sl.tz)
      dummy.scale.setScalar(s > 0.001 ? 0.35 + 0.65 * s : 0)
      dummy.updateMatrix(); m.setMatrixAt(i, dummy.matrix)
    }
    m.instanceMatrix.needsUpdate = true
  })
  return <instancedMesh key={total} ref={mesh} args={[undefined, undefined, total]} frustumCulled={false}>
    <cylinderGeometry args={[COIN_R, COIN_R, COIN_T, 36]} />
    <meshStandardMaterial attach="material-0" color="#f1c24f" metalness={1} roughness={0.24} envMapIntensity={1.7} />
    <meshStandardMaterial attach="material-1" color="#ffffff" map={map} bumpMap={bump} bumpScale={0.5} metalness={1} roughness={0.26} envMapIntensity={1.7} />
    <meshStandardMaterial attach="material-2" color="#ffffff" map={map} bumpMap={bump} bumpScale={0.5} metalness={1} roughness={0.26} envMapIntensity={1.7} />
  </instancedMesh>
}

function Glass({ opacity = 0.17 }: { opacity?: number }) {
  return <meshPhysicalMaterial color="#ffffff" transparent opacity={opacity} roughness={0.02} metalness={0} clearcoat={1} clearcoatRoughness={0}
    envMapIntensity={2.8} ior={1.5} iridescence={0.7} iridescenceIOR={1.3} iridescenceThicknessRange={[100, 420]} side={THREE.DoubleSide} depthWrite={false} />
}
const Metal = ({ color = '#e3e3f2' }: { color?: string }) => <meshStandardMaterial color={color} metalness={1} roughness={0.22} envMapIntensity={1.6} />
const Edges = ({ size, color = '#ffffff', opacity = 0.55 }: { size: [number, number, number]; color?: string; opacity?: number }) => {
  const g = useMemo(() => new THREE.EdgesGeometry(new THREE.BoxGeometry(...size)), [size])
  return <lineSegments geometry={g}><lineBasicMaterial color={color} transparent opacity={opacity} toneMapped={false} /></lineSegments>
}

function Jar({ color }: { color: string }) {
  const geo = useMemo(() => new THREE.LatheGeometry([[0, -0.86], [0.36, -0.86], [0.43, -0.82], [0.46, -0.7], [0.46, 0.34], [0.43, 0.54], [0.34, 0.68], [0.31, 0.74], [0.31, 0.92], [0.34, 0.94], [0.345, 0.99], [0.31, 1.0]].map(([x, y]) => new THREE.Vector2(x, y)), 72), [])
  return <group>
    <mesh geometry={geo}><Glass /></mesh>
    {[0.8, 0.86, 0.92].map(y => <mesh key={y} position={[0, y, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.32, 0.012, 12, 72]} /><Metal /></mesh>)}
    <mesh position={[0, -0.86, 0]}><cylinderGeometry args={[0.38, 0.38, 0.03, 48]} /><meshPhysicalMaterial color={color} transparent opacity={0.55} roughness={0.1} metalness={0.2} /></mesh>
  </group>
}

function Chest({ color }: { color: string }) {
  const badge = useMemo(() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; g.fillStyle = '#dcdce8'; g.fillRect(0, 0, 128, 128); g.fillStyle = '#6a6a80'; g.font = 'bold 90px -apple-system, Arial, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText('₦', 64, 70); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }, [])
  return <group>
    <RoundedBox args={[1.6, 0.8, 1.0]} radius={0.05} smoothness={4} position={[0, -0.4, 0]}><Glass opacity={0.15} /></RoundedBox>
    <group position={[0, -0.4, 0]}><Edges size={[1.6, 0.8, 1.0]} /></group>
    <group position={[0, 0, -0.5]} rotation={[-1.85, 0, 0]}>
      <RoundedBox args={[1.6, 0.05, 1.0]} radius={0.02} position={[0, 0, 0.5]}><Glass opacity={0.2} /></RoundedBox>
      <group position={[0, 0, 0.5]}><Edges size={[1.6, 0.05, 1.0]} /></group>
    </group>
    <RoundedBox args={[0.34, 0.34, 0.05]} radius={0.04} position={[0, -0.3, 0.52]}><meshStandardMaterial map={badge} metalness={0.9} roughness={0.25} envMapIntensity={1.6} /></RoundedBox>
    <mesh position={[0, -0.8, 0]}><boxGeometry args={[1.56, 0.02, 0.96]} /><meshPhysicalMaterial color={color} transparent opacity={0.4} roughness={0.1} /></mesh>
  </group>
}

function Safe({ color }: { color: string }) {
  return <group position={[0, -0.2, 0]}>
    <RoundedBox args={[1.5, 1.2, 1.0]} radius={0.06} smoothness={4}><Glass opacity={0.13} /></RoundedBox>
    <Edges size={[1.5, 1.2, 1.0]} color={color} opacity={1} />
    <group position={[0, 0, 0.5]}><Edges size={[1.34, 1.04, 0.02]} color={color} opacity={0.9} /></group>
    <group position={[0.8, 0.0, 0.45]}><RoundedBox args={[0.08, 0.5, 0.1]} radius={0.03}><meshStandardMaterial color="#f0b955" metalness={1} roughness={0.25} emissive="#f0a030" emissiveIntensity={0.25} /></RoundedBox></group>
    <mesh position={[0.45, 0.25, 0.52]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.09, 0.014, 12, 40]} /><Metal /></mesh>
    <mesh position={[0, -0.6, 0]}><boxGeometry args={[1.46, 0.02, 0.96]} /><meshPhysicalMaterial color={color} transparent opacity={0.45} roughness={0.1} emissive={color} emissiveIntensity={0.25} /></mesh>
  </group>
}

function Piggy({ color }: { color: string }) {
  return <group rotation={[0, -0.45, 0]}>
    <mesh scale={[0.85, 0.62, 0.6]}><sphereGeometry args={[1, 64, 48]} /><Glass opacity={0.16} /></mesh>
    <mesh position={[0.88, -0.03, 0]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.2, 0.22, 0.22, 36]} /><Glass opacity={0.22} /></mesh>
    {[-0.07, 0.07].map(z => <mesh key={z} position={[1.0, -0.03, z]} rotation={[0, 0, Math.PI / 2]}><cylinderGeometry args={[0.025, 0.025, 0.03, 16]} /><meshStandardMaterial color="#35243f" /></mesh>)}
    {[-0.3, 0.3].map(z => <mesh key={z} position={[0.45, 0.58, z]} rotation={[0.2 * Math.sign(z), 0, 0.15]}><coneGeometry args={[0.13, 0.26, 24]} /><Glass opacity={0.22} /></mesh>)}
    {[[-0.45, -0.3], [-0.45, 0.3], [0.45, -0.3], [0.45, 0.3]].map(([x, z], i) => <mesh key={i} position={[x, -0.56, z]}><cylinderGeometry args={[0.13, 0.15, 0.3, 24]} /><Glass opacity={0.05} /></mesh>)}
    <mesh position={[-0.88, 0.05, 0]} rotation={[0, Math.PI / 2, 0]}><torusGeometry args={[0.07, 0.018, 10, 24]} /><Glass opacity={0.3} /></mesh>
    <mesh position={[0, 0.615, 0]}><boxGeometry args={[0.34, 0.015, 0.05]} /><meshStandardMaterial color={color} emissive={color} emissiveIntensity={0.6} /></mesh>
  </group>
}

function Scene({ style, fill, color, interactive }: { style: ContainerStyle; fill: number; color: string; interactive: boolean }) {
  const slots = useMemo(() => buildSlots(CAVITY[style]), [style])
  const g = useRef<THREE.Group>(null)
  useFrame(st => { if (!interactive && g.current) g.current.rotation.y = Math.sin(st.clock.elapsedTime * 0.45) * 0.3 })
  const Body = { jar: Jar, chest: Chest, safe: Safe, piggy: Piggy }[style]
  const Wrapper = interactive ? ({ children }: any) => <group>{children}</group> : ({ children }: any) => <Float speed={1.5} rotationIntensity={0.06} floatIntensity={0.3}>{children}</Float>
  return <>
    <ambientLight intensity={0.3} />
    <directionalLight position={[3, 4.5, 3]} intensity={1.8} color="#fff3dd" />
    <pointLight position={[-3, 1.2, -2]} intensity={16} color={color} />
    <pointLight position={[3, 0.5, -2]} intensity={8} color="#4F7CFF" />
    <Environment resolution={256}>
      <Lightformer form="rect" intensity={7} color="#fff1d6" position={[0, 4, 2]} scale={[7, 2.5, 1]} />
      <Lightformer form="rect" intensity={3.5} color="#ffffff" position={[-4, 0.5, 2]} scale={[1.5, 6, 1]} />
      <Lightformer form="rect" intensity={3} color={color} position={[4, 0.5, -1]} scale={[1.5, 6, 1]} />
      <Lightformer form="ring" intensity={2.5} color="#ffd9a0" position={[0, 1, -4]} scale={4} />
      <Lightformer form="rect" intensity={1.2} color="#4F7CFF" position={[0, -3, 1]} scale={[8, 1, 1]} />
    </Environment>
    <Wrapper>
      <group ref={g}>
        <Coins slots={slots} fill={fill} />
        <Body color={color} />
      </group>
    </Wrapper>
    <ContactShadows position={[0, FLOOR[style], 0]} opacity={0.6} scale={5} blur={2.4} far={2} />
    {interactive && <OrbitControls enableZoom={false} enablePan={false} minPolarAngle={Math.PI / 3.2} maxPolarAngle={Math.PI / 1.9} />}
  </>
}

export default function Jar3D({ fill, color, height = 220, style = 'jar', interactive = false }: { fill: number; color: string; height?: number; style?: ContainerStyle; interactive?: boolean }) {
  const wide = style !== 'jar'
  return <div style={{ height, touchAction: interactive ? 'pan-y' : undefined }} aria-hidden="true">
    <Canvas dpr={[1, 1.6]} camera={{ position: [0, 0.3, wide ? 3.9 : 3.35], fov: 32 }} gl={{ antialias: true, alpha: true }}>
      <Suspense fallback={null}><Scene style={style} fill={fill} color={color} interactive={interactive} /></Suspense>
    </Canvas></div>
}
