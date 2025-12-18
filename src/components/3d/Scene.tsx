'use client';

import { Canvas, useFrame } from '@react-three/fiber';
import CyberpunkParticles from '../../../components/canvas/CyberpunkParticles';
import { OrbitControls, Html, useGLTF } from '@react-three/drei';
import { ARButton, XR } from '@react-three/xr';
import { useHandGestures } from '@/hooks/useHandGestures';
import { useState, Suspense } from 'react';

// A simple fallback component to show while the model is loading
const Loader = () => {
  return (
    <Html center>
      <div style={{ color: 'white', fontSize: '24px' }}>Loading Model...</div>
    </Html>
  );
};

// This component loads and displays the GLB model from a URL
const Model = ({ url, gesture }: { url: string; gesture: string }) => {
  const { scene } = useGLTF(url);

  // Example of interaction: change scale based on gesture
  useFrame(() => {
    if (gesture === 'Open_Palm') {
      scene.scale.set(1, 1, 1);
    } else if (gesture === 'Closed_Fist') {
      scene.scale.set(0.5, 0.5, 0.5);
    }
  });

  // We clone the scene to avoid issues with multiple instances
  return <primitive object={scene.clone()} scale={0.1} position={[0, 0, -0.5]} />;
};

// The original Box component, used as a default before a model is generated
const Box = ({ gesture }: { gesture: string }) => {
  const [color, setColor] = useState('orange');

  useFrame(() => {
    switch (gesture) {
      case 'Closed_Fist': setColor('red'); break;
      case 'Open_Palm': setColor('green'); break;
      default: setColor('orange'); break;
    }
  });

  return (
    <mesh position={[0, 0.1, -0.5]}>
      <boxGeometry args={[0.2, 0.2, 0.2]} />
      <meshStandardMaterial color={color} />
    </mesh>
  );
};

// This component encapsulates gesture detection and renders the correct object
const GestureController = ({ modelUrl }: { modelUrl: string | null }) => {
  const { gestures } = useHandGestures();
  const [detectedGesture, setDetectedGesture] = useState('None');

  useFrame(() => {
    if (gestures && gestures.gestures.length > 0 && gestures.gestures[0].length > 0) {
      setDetectedGesture(gestures.gestures[0][0].categoryName);
    } else {
      setDetectedGesture('None');
    }
  });

  return (
    <>
      <Suspense fallback={<Loader />}>
        {modelUrl ? (
          <Model url={modelUrl} gesture={detectedGesture} />
        ) : (
          <Box gesture={detectedGesture} />
        )}
      </Suspense>
      <Html position={[-0.5, 0.5, -1]}>
        <div style={{
          backgroundColor: 'rgba(0, 0, 0, 0.7)',
          color: 'white',
          padding: '10px 15px',
          borderRadius: '8px',
          width: '200px',
          fontFamily: 'sans-serif'
        }}>
          <p style={{ margin: 0, padding: 0, fontSize: '14px', opacity: 0.8 }}>Detected Gesture:</p>
          <p style={{ margin: '5px 0 0 0', padding: 0, fontWeight: 'bold', fontSize: '20px' }}>
            {detectedGesture}
          </p>
        </div>
      </Html>
    </>
  );
};

const Scene = ({ modelUrl }: { modelUrl: string | null }) => {
  return (
    <>
      <ARButton />
      <Canvas>
        <XR>
          <CyberpunkParticles />
          <ambientLight intensity={1.5} />
          <pointLight position={[10, 10, 10]} />
          <GestureController modelUrl={modelUrl} />
          <OrbitControls />
        </XR>
      </Canvas>
    </>
  );
};

export default Scene;