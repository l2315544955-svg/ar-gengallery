'use client'

import { useRef, useLayoutEffect, useEffect } from 'react'
import { useLoader, useFrame, useThree } from '@react-three/fiber'
import { GLTFLoader } from 'three/examples/jsm/loaders/GLTFLoader'
import { Suspense } from 'react'
import * as THREE from 'three'
import type { HandResult } from '@/hooks/useHandGesture'
import ModelErrorBoundary from './ModelErrorBoundary' // Import the error boundary

// Define the props type for the component
interface ModelProps {
  url: string;
  leftHand: HandResult;
  rightHand: HandResult;
}

interface LoadedModelProps extends ModelProps {}

// Store target values for smooth interpolation
const target = {
  rotation: new THREE.Euler(0, 0, 0),
  scale: new THREE.Vector3(1, 1, 1),
}

function LoadedModel({ url, leftHand, rightHand }: LoadedModelProps) {
  const gltf = useLoader(GLTFLoader, url)
  const modelRef = useRef<THREE.Group>(null!)
  const { viewport } = useThree()

  // Effect for memory management: clean up blob URLs
  useEffect(() => {
    return () => {
      if (url.startsWith('blob:')) {
        URL.revokeObjectURL(url);
        console.log(`Revoked blob URL: ${url}`);
      }
    };
  }, [url]);

  // This effect runs once after the model is loaded to set its initial scale and materials.
  useLayoutEffect(() => {
    if (gltf.scene) {
      // --- Scaling and Centering ---
      const box = new THREE.Box3().setFromObject(gltf.scene);
      const size = box.getSize(new THREE.Vector3());
      const center = box.getCenter(new THREE.Vector3());

      const maxSize = Math.max(size.x, size.y, size.z);
      const desiredSize = viewport.height * 0.8; // Target 80% of the viewport height
      const scale = desiredSize / maxSize;

      gltf.scene.scale.set(scale, scale, scale);
      gltf.scene.position.sub(center.multiplyScalar(scale));


      target.scale.set(scale, scale, scale);

      // --- Auto-Material Polish ---
      gltf.scene.traverse((node) => {
        if (node instanceof THREE.Mesh) {
          node.castShadow = true;
          node.receiveShadow = true;

          if (node.material instanceof THREE.MeshStandardMaterial) {
            node.material.envMapIntensity = 2.0; // Boost reflections
            if (node.material.metalness < 0.8) {
              node.material.metalness = 0.8; // Make it more metallic
            }
            node.material.needsUpdate = true;
          }
        }
      });
    }
  }, [gltf, viewport.height]);

  useFrame(() => {
    if (!modelRef.current) return;

    // Left Hand: Dragging
    if (leftHand.gesture === 'PINCH' && leftHand.landmarks) {
      const indexTip = leftHand.landmarks[8];
      const targetX = (indexTip.x - 0.5) * viewport.width;
      const targetY = -(indexTip.y - 0.5) * viewport.height;
      const targetPosition = new THREE.Vector3(targetX, targetY, modelRef.current.position.z);
      modelRef.current.position.lerp(targetPosition, 0.2);
    }

    // Right Hand: Rotation and Scaling
    if (rightHand.landmarks) {
      const landmarks = rightHand.landmarks;
      const wrist = landmarks[0];

      const fingerTips = [landmarks[8], landmarks[12], landmarks[16], landmarks[20]];
      const avgDist = fingerTips.reduce((sum, tip) => {
        return sum + Math.sqrt(Math.pow(tip.x - wrist.x, 2) + Math.pow(tip.y - wrist.y, 2));
      }, 0) / fingerTips.length;
      
      const scaleFactor = THREE.MathUtils.mapLinear(avgDist, 0.1, 0.3, modelRef.current.scale.x * 0.8, modelRef.current.scale.x * 1.5);
      target.scale.set(scaleFactor, scaleFactor, scaleFactor);

      const mcp = landmarks[9];
      const dx = mcp.x - wrist.x;
      const dy = mcp.y - wrist.y;
      const angle = Math.atan2(dy, dx);
      
      target.rotation.y = THREE.MathUtils.mapLinear(angle, -Math.PI / 2, Math.PI / 2, -Math.PI, Math.PI);
      target.rotation.x = THREE.MathUtils.mapLinear(mcp.y, 0.8, 0.2, -Math.PI / 4, Math.PI / 4);
    }

    // Apply transformations with smoothing
    modelRef.current.scale.lerp(target.scale, 0.1);
    modelRef.current.rotation.x += (target.rotation.x - modelRef.current.rotation.x) * 0.1;
    modelRef.current.rotation.y += (target.rotation.y - modelRef.current.rotation.y) * 0.1;
  });

  return <primitive ref={modelRef} object={gltf.scene} />
}

export default function Model({ url, leftHand, rightHand }: ModelProps) {
  return (
    <Suspense fallback={<mesh position={[0, 1.5, -2]}><boxGeometry args={[0.2, 0.2, 0.2]} /><meshStandardMaterial color="lightblue" /></mesh>}> 
      <ModelErrorBoundary>
        <LoadedModel url={url} leftHand={leftHand} rightHand={rightHand} />
      </ModelErrorBoundary>
    </Suspense>
  )
}
