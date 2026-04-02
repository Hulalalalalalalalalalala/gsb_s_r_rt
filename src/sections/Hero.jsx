import { Canvas } from "@react-three/fiber";
import { Planet } from "../components/Planet";
import { Environment, Float, Lightformer } from "@react-three/drei";
import { useMediaQuery } from "react-responsive";
import AnimatedHeaderSection from "../components/AnimatedHeaderSection";
import { useScrollVisibility } from "../hooks/useScrollVisibility";
import { useState, useCallback, useRef } from "react";

const Hero = () => {
  const isMobile = useMediaQuery({ maxWidth: 853 });
  const text = `I help growing brands and startups gain an
unfair advantage through premium
results driven webs/apps`;
  
  const visibilityRef = useRef(0);
  const [, forceUpdate] = useState({});
  
  const handleVisibilityChange = useCallback((ratio) => {
    visibilityRef.current = ratio;
    forceUpdate({});
  }, []);
  
  const elementRef = useScrollVisibility(handleVisibilityChange);

  return (
    <section id="home" ref={elementRef} className="flex flex-col justify-end min-h-screen">
      <figure
        className="absolute inset-0 -z-10"
        style={{ width: "100%", height: "100vh" }}
      >
        <Canvas
          shadows
          camera={{ position: [0, 0, -10], fov: 17.5, near: 1, far: 20 }}
          eventSource={document.body}
        >
          <ambientLight intensity={0.5} />
          <Float speed={0.5}>
            <Planet scale={isMobile ? 0.7 : 1} visibilityRatio={visibilityRef.current} />
          </Float>
          <Environment resolution={256}>
            <group rotation={[-Math.PI / 3, 4, 1]}>
              <Lightformer
                form={"circle"}
                intensity={2}
                position={[0, 5, -9]}
                scale={10}
              />
              <Lightformer
                form={"circle"}
                intensity={2}
                position={[0, 3, 1]}
                scale={10}
              />
              <Lightformer
                form={"circle"}
                intensity={2}
                position={[-5, -1, -1]}
                scale={10}
              />
              <Lightformer
                form={"circle"}
                intensity={2}
                position={[10, 1, 0]}
                scale={16}
              />
            </group>
          </Environment>
        </Canvas>
      </figure>
      <div style={{ pointerEvents: "none" }}>
        <AnimatedHeaderSection
          subTitle={"404 No Bugs Found"}
          title={"John\u00A0Doe\u00A0Smith"}
          text={text}
          textColor={"text-black"}
        />
      </div>
    </section>
  );
};

export default Hero;
