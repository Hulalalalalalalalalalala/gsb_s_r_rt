import React, { useRef, useEffect } from "react";
import { useFrame, useThree } from "@react-three/fiber";
import { Planet } from "./Planet";
import { useReducedMotion, damp } from "../hooks/useScrollProgress";
import * as THREE from "three";

export function PlanetEnhanced({ containerRef, scale = 1, ...props }) {
  const outerGroupRef = useRef(null);
  const particlesRef = useRef(null);
  const hoverStateRef = useRef({ x: 0, y: 0, pressed: 0 });
  const targetRotationRef = useRef({ x: 0, y: 0 });
  const currentRotationRef = useRef({ x: 0, y: 0 });
  const reducedMotionRef = useReducedMotion();
  const { viewport, size } = useThree();

  const particleCount = 120;

  useEffect(() => {
    if (!particlesRef.current) return;

    const positions = new Float32Array(particleCount * 3);
    const sizes = new Float32Array(particleCount);

    for (let i = 0; i < particleCount; i++) {
      const radius = 2.2 + Math.random() * 0.8;
      const theta = Math.random() * Math.PI * 2;
      const phi = Math.acos(2 * Math.random() - 1);

      positions[i * 3] = radius * Math.sin(phi) * Math.cos(theta);
      positions[i * 3 + 1] = radius * Math.sin(phi) * Math.sin(theta);
      positions[i * 3 + 2] = radius * Math.cos(phi);
      sizes[i] = 0.02 + Math.random() * 0.04;
    }

    particlesRef.current.geometry.setAttribute("position", new THREE.BufferAttribute(positions, 3));
    particlesRef.current.geometry.setAttribute("size", new THREE.BufferAttribute(sizes, 1));
  }, []);

  const handlePointerMove = (e) => {
    if (reducedMotionRef.current) return;
    e.stopPropagation();

    const x = e.point.x * 0.2;
    const y = e.point.y * 0.2;

    hoverStateRef.current.x = x;
    hoverStateRef.current.y = y;
    document.body.style.cursor = 'pointer';
  };

  const handlePointerDown = (e) => {
    if (reducedMotionRef.current) return;
    e.stopPropagation();
    hoverStateRef.current.pressed = 1;
  };

  const handlePointerUp = (e) => {
    e.stopPropagation();
    hoverStateRef.current.pressed = 0;
  };

  const handlePointerLeave = (e) => {
    e.stopPropagation();
    hoverStateRef.current.x = 0;
    hoverStateRef.current.y = 0;
    hoverStateRef.current.pressed = 0;
    document.body.style.cursor = 'auto';
  };

  useFrame((state, delta) => {
    if (!outerGroupRef.current) return;

    const safeDelta = Math.min(delta, 0.05);
    const reducedMotion = reducedMotionRef.current;

    let scrollProgress = 0;
    if (containerRef && containerRef.current) {
      scrollProgress = containerRef.current || 0;
    }

    const scrollFactor = reducedMotion ? 0 : 2.5;
    targetRotationRef.current.y = (1 - scrollProgress) * Math.PI * scrollFactor;

    const parallaxFactor = reducedMotion ? 0 : 0.8;
    targetRotationRef.current.x = hoverStateRef.current.y * parallaxFactor;
    targetRotationRef.current.y += hoverStateRef.current.x * parallaxFactor;

    currentRotationRef.current.x = damp(
      currentRotationRef.current.x,
      targetRotationRef.current.x,
      6,
      safeDelta
    );
    currentRotationRef.current.y = damp(
      currentRotationRef.current.y,
      targetRotationRef.current.y,
      6,
      safeDelta
    );

    outerGroupRef.current.rotation.x = currentRotationRef.current.x;
    outerGroupRef.current.rotation.y = currentRotationRef.current.y;

    const isHovering = Math.abs(hoverStateRef.current.x) > 0.01 || Math.abs(hoverStateRef.current.y) > 0.01;
    const pressScale = reducedMotion ? 1 : 1 + hoverStateRef.current.pressed * 0.1;
    const hoverScale = reducedMotion ? 1 : 1 + (isHovering ? 0.03 : 0);
    const baseScale = scale;
    outerGroupRef.current.scale.setScalar(baseScale * pressScale * hoverScale);

    if (particlesRef.current && !reducedMotion) {
      particlesRef.current.rotation.y += safeDelta * 0.05;
      particlesRef.current.rotation.x += safeDelta * 0.02;
      const targetOpacity = isHovering ? 0.9 : 0.6;
      particlesRef.current.material.opacity = damp(
        particlesRef.current.material.opacity,
        targetOpacity,
        6,
        safeDelta
      );
    }
  });

  const responsiveScale = size.width < 853 ? 0.7 : 1;
  const finalScale = scale * responsiveScale;

  return (
    <group ref={outerGroupRef} {...props}>
      <points ref={particlesRef}>
        <bufferGeometry />
        <pointsMaterial
          color="#a78bfa"
          size={0.05}
          sizeAttenuation
          transparent
          opacity={0.6}
          depthWrite={false}
        />
      </points>

      <mesh
        onPointerMove={handlePointerMove}
        onPointerDown={handlePointerDown}
        onPointerUp={handlePointerUp}
        onPointerLeave={handlePointerLeave}
      >
        <sphereGeometry args={[10, 32, 32]} />
        <meshBasicMaterial transparent opacity={0} />
      </mesh>

      <Planet scale={finalScale} />
    </group>
  );
}
