import { Suspense, useMemo, useRef } from 'react'
import { Canvas, useFrame } from '@react-three/fiber'
import { Environment, Lightformer, ContactShadows, Float } from '@react-three/drei'
import * as THREE from 'three'

const COINS = 28
function Coins({ fill, color }: { fill: number; color: string }) {
  const refs = useRef<(THREE.Mesh | null)[]>([]); const cur = useRef(fill)
  const seeds = useMemo(() => Array.from({ length: COINS }, (_, i) => ({ rot: Math.sin(i * 12.9898) * 0.5, dx: Math.sin(i * 78.233) * 0.13, dz: Math.cos(i * 37.719) * 0.13 })), [])
  useFrame((_, dt) => {
    cur.current += (fill - cur.current) * Math.min(1, dt * 3.2)   // smooth deposit/withdraw animation
    const level = cur.current * COINS
    refs.current.forEach((m, i) => { if (!m) return
      const s = THREE.MathUtils.clamp(level - i, 0, 1); m.visible = s > 0.01; m.scale.setScalar(s)
      m.position.y = -0.82 + i * 0.058 + (1 - s) * 0.5 })
  })
  return <>{seeds.map((s, i) => (
    <mesh key={i} ref={el => (refs.current[i] = el)} position={[s.dx, -0.82, s.dz]} rotation={[0, 0, s.rot * 0.3]} castShadow>
      <cylinderGeometry args={[0.3, 0.3, 0.045, 40]} />
      <meshStandardMaterial color={i % 5 === 0 ? '#F4E3A1' : '#E2B84B'} metalness={0.95} roughness={0.28} emissive={color} emissiveIntensity={0.04} />
    </mesh>))}</>
}
function Jar({ fill, color }: { fill: number; color: string }) {
  const g = useRef<THREE.Group>(null)
  useFrame((st) => { if (g.current) g.current.rotation.y = Math.sin(st.clock.elapsedTime * 0.5) * 0.35 })
  return <group ref={g}>
    <mesh position={[0, 0, 0]}><cylinderGeometry args={[0.52, 0.5, 1.8, 64, 1, true]} />
      <meshPhysicalMaterial color="#ffffff" transmission={0.92} thickness={0.12} roughness={0.03} ior={1.45} transparent opacity={1} side={THREE.DoubleSide} envMapIntensity={1.3} clearcoat={1} attenuationColor={color} attenuationDistance={3} /></mesh>
    <mesh position={[0, -0.9, 0]}><cylinderGeometry args={[0.5, 0.5, 0.06, 64]} /><meshPhysicalMaterial color={color} transmission={0.6} roughness={0.1} thickness={0.5} /></mesh>
    <mesh position={[0, 0.92, 0]} rotation={[Math.PI / 2, 0, 0]}><torusGeometry args={[0.5, 0.025, 16, 64]} /><meshStandardMaterial color="#d9d9ee" metalness={1} roughness={0.2} /></mesh>
    <Coins fill={fill} color={color} />
  </group>
}
export default function Jar3D({ fill, color, height = 220 }: { fill: number; color: string; height?: number }) {
  return <div style={{ height }} aria-hidden="true">
    <Canvas dpr={[1, 1.75]} camera={{ position: [0, 0.2, 3.6], fov: 32 }} gl={{ antialias: true, alpha: true }} shadows>
      <Suspense fallback={null}>
        <ambientLight intensity={0.35} /><directionalLight position={[3, 4, 3]} intensity={1.6} castShadow color="#ffffff" />
        <pointLight position={[-3, 1, -2]} intensity={14} color={color} />
        <Environment resolution={256}><Lightformer form="rect" intensity={4} position={[0, 3, 2]} scale={[6, 2, 1]} /><Lightformer form="rect" intensity={2} color={color} position={[-4, 0, 1]} scale={[2, 6, 1]} /><Lightformer form="rect" intensity={2} color="#4F7CFF" position={[4, 0, -1]} scale={[2, 6, 1]} /></Environment>
        <Float speed={1.4} rotationIntensity={0.1} floatIntensity={0.35}><Jar fill={fill} color={color} /></Float>
        <ContactShadows position={[0, -1.15, 0]} opacity={0.55} scale={4} blur={2.6} far={2} />
      </Suspense>
    </Canvas></div>
}
