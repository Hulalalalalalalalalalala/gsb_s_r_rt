import React, { useRef, useMemo, useEffect } from "react";
import { useFrame } from "@react-three/fiber";
import { Planet } from "./Planet";
import { lerp } from "../lib/viewport";

function Particles({ count = 80, reducedMotion }) {
  const points = useMemo(() => {
    const positions = new Float32Array(count * 3);
    const sizes = new Float32Array(count);
    for (let i = 0; i < count; i++) {
      const radius = 1.8 + Math.random() * 1.2;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);
      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = radius * Math.cos(phi);
      sizes[i] = 0.01 + Math.random() * 0.02;
    }
    return { positions, sizes };
  }, [count]);

  const particlesRef = useRef(null);

  useFrame((state, delta) => {
    if (particlesRef.current && !reducedMotion) {
      particlesRef.current.rotation.y += delta * 0.05;
      particlesRef.current.rotation.x = Math.sin(state.clock.elapsedTime * 0.2) * 0.1;
    }
  });

  return (
    <points ref={particlesRef}>
      <bufferGeometry>
        <bufferAttribute
          attach="attributes-position"
          count={count}
          array={points.positions}
          itemSize={3}
        />
      </bufferGeometry>
      <pointsMaterial
        size={reducedMotion ? 0.01 : 0.025}
        color="#a0a0a0"
        transparent
        opacity={reducedMotion ? 0.3 : 0.6}
        sizeAttenuation
      />
    </points>
  );
}

export default function PlanetScene({ visibilityRef, reducedMotion, isMobile, ...props }) {
  const scrollRotationRef = useRef(null);
  const ringRef = useRef(null);
  const baseRotation = useRef(0);
  const scrollOffset = useRef(0);
  const pointerRef = useRef({ x: 0, y: 0 });
  const targetPointer = useRef({ x: 0, y: 0 });
  const hoverRef = useRef(false);
  const pressedRef = useRef(false);
  const targetScale = useRef(1);

  useFrame((_, delta) => {
    if (scrollRotationRef.current) {
      if (!reducedMotion) {
        baseRotation.current += delta * 0.1;
      }

      const targetScrollOffset = (visibilityRef.current - 0.5) * Math.PI * 0.8;
      scrollOffset.current = lerp(scrollOffset.current, targetScrollOffset, 0.06);

      scrollRotationRef.current.rotation.y = baseRotation.current + scrollOffset.current;

      if (!reducedMotion) {
        targetPointer.current.x = lerp(targetPointer.current.x, pointerRef.current.x * 0.15, 0.05);
        targetPointer.current.y = lerp(targetPointer.current.y, pointerRef.current.y * 0.15, 0.05);
        scrollRotationRef.current.rotation.x = targetPointer.current.y;
        scrollRotationRef.current.rotation.z = targetPointer.current.x;
      }
    }

    if (ringRef.current) {
      if (hoverRef.current) {
        targetScale.current = reducedMotion ? 1.02 : 1.12;
      } else if (pressedRef.current) {
        targetScale.current = reducedMotion ? 0.99 : 0.93;
      } else {
        targetScale.current = 1;
      }
      ringRef.current.scale.x = lerp(ringRef.current.scale.x, targetScale.current, 0.12);
      ringRef.current.scale.y = lerp(ringRef.current.scale.y, targetScale.current, 0.12);
      ringRef.current.scale.z = lerp(ringRef.current.scale.z, targetScale.current, 0.12);

      ringRef.current.material.emissiveIntensity = reducedMotion
        ? 0.1
        : hoverRef.current
        ? 0.6
        : 0.2;
    }
  });

  const handlePointerMove = (e) => {
    e.stopPropagation();
    const x = (e.point.x / 3) * 2;
    const y = (e.point.y / 3) * 2;
    pointerRef.current = { x, y };
  };

  const handlePointerOver = (e) => {
    e.stopPropagation();
    hoverRef.current = true;
    document.body.style.cursor = "pointer";
  };

  const handlePointerOut = (e) => {
    e.stopPropagation();
    hoverRef.current = false;
    pressedRef.current = false;
    document.body.style.cursor = "auto";
    pointerRef.current = { x: 0, y: 0 };
  };

  const handlePointerDown = (e) => {
    e.stopPropagation();
    pressedRef.current = true;
  };

  const handlePointerUp = (e) => {
    e.stopPropagation();
    pressedRef.current = false;
  };

  useEffect(() => {
    return () => {
      document.body.style.cursor = "auto";
    };
  }, []);

  return (
    <group ref={scrollRotationRef} {...props}>
      <mesh
        onPointerMove={handlePointerMove}
        onPointerOver={handlePointerOver}
        onPointerOut={handlePointerOut}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        scale={isMobile ? 0.7 : 1}
        position={[0, 0, 2]}
      >
        <sphereGeometry args={[2.5, 16, 16]} />
        <meshBasicMaterial color="white" transparent opacity={0.001} />
      </mesh>
      <Planet scale={isMobile ? 0.7 : 1} />
      <mesh ref={ringRef} rotation={[Math.PI / 2, 0, 0]} position={[0, 0, 0]} scale={isMobile ? 0.7 : 1}>
        <torusGeometry args={[1.5, 0.008, 16, 100]} />
        <meshStandardMaterial
          color="#94a3b8"
          emissive="#475569"
          transparent
          opacity={reducedMotion ? 0.4 : 0.7}
        />
      </mesh>
      <Particles count={isMobile ? 40 : 80} reducedMotion={reducedMotion} />
    </group>
  );
}
