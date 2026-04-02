import { useRef } from "react";
import { Canvas } from "@react-three/fiber";
import { Environment, Lightformer } from "@react-three/drei";
import { useMediaQuery } from "react-responsive";
import AnimatedHeaderSection from "../components/AnimatedHeaderSection";
import PlanetScene from "../components/PlanetScene";
import { useElementVisibility, useReducedMotion } from "../lib/viewport";

const Hero = () => {
  const sectionRef = useRef(null);
  const visibilityRef = useElementVisibility(sectionRef);
  const reducedMotion = useReducedMotion();
  const isMobile = useMediaQuery({ maxWidth: 853 });

  const text = `I help growing brands and startups gain an
unfair advantage through premium
results driven webs/apps`;

  return (
    <section ref={sectionRef} id="home" className="relative flex flex-col justify-end min-h-screen">
      <figure
        className="absolute inset-0 z-0 pointer-events-auto"
        style={{ width: "100%", height: "100vh" }}
      >
        <Canvas
          shadows
          camera={{ position: [0, 0, -10], fov: 17.5, near: 1, far: 20 }}
          style={{ pointerEvents: "auto" }}
        >
          <ambientLight intensity={0.5} />
          <PlanetScene
            visibilityRef={visibilityRef}
            reducedMotion={reducedMotion}
            isMobile={isMobile}
          />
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
      <div className="relative z-10 pointer-events-none">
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
