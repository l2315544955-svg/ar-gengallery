import * as THREE from 'three'
import { useMemo, useRef, useEffect } from 'react'
import { createPortal, useFrame, useThree } from '@react-three/fiber'
import { useFBO } from '@react-three/drei'

// Simulation Shader: Handles particle physics
const simulationVertexShader = `
varying vec2 vUv;
void main() {
  vUv = uv;
  gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0);
}
`

const simulationFragmentShader = `
varying vec2 vUv;
uniform sampler2D uTexture; // Previous frame's positions
uniform vec3 uMouse;
uniform float uTime;

// 2D Curl Noise function
vec2 curl(vec2 p) {
    const float e = 0.1;
    vec2 dx = vec2(e, 0.0);
    vec2 dy = vec2(0.0, e);

    float x = sin(p.x) * cos(p.y);
    float y = cos(p.x) * sin(p.y);

    float x1 = sin(p.x + dx.x) * cos(p.y + dx.y);
    float y1 = cos(p.x + dx.x) * sin(p.y + dx.y);

    float x2 = sin(p.x + dy.x) * cos(p.y + dy.y);
    float y2 = cos(p.x + dy.x) * sin(p.y + dy.y);

    float dx_val = x1 - x;
    float dy_val = y1 - y;

    return vec2(dy_val, -dx_val);
}

void main() {
    // Read previous position from the texture
    vec3 pos = texture2D(uTexture, vUv).xyz;

    // Mouse repulsion force
    float dist = distance(pos, uMouse);
    if (dist < 0.4) {
        vec3 dir = normalize(pos - uMouse);
        pos += dir * (0.4 - dist) * 0.1; // Apply a strong push away from the mouse
    }

    // Idle flow using Curl Noise
    vec2 flow = curl(pos.xy * 0.5 + uTime * 0.01) * 0.005;
    pos.xy += flow;

    // Return the new position
    gl_FragColor = vec4(pos, 1.0);
}
`

// Render Shader: Displays the particles
const renderVertexShader = `
uniform sampler2D uPositions;
uniform float uPointSize;

void main() {
    vec3 pos = texture2D(uPositions, position.xy).xyz;
    gl_Position = projectionMatrix * modelViewMatrix * vec4(pos, 1.0);
    gl_PointSize = uPointSize / gl_Position.w;
}
`

const renderFragmentShader = `
uniform vec3 uColor1;
uniform vec3 uColor2;

void main() {
    float dist = distance(gl_PointCoord, vec2(0.5));
    if (dist > 0.5) discard; // Create circular points

    float strength = smoothstep(0.5, 0.1, dist);

    // Mix colors based on the point's coordinate
    vec3 color = mix(uColor1, uColor2, gl_PointCoord.x);
    
    // Add a hot white center
    vec3 finalColor = mix(color, vec3(1.0), smoothstep(0.2, 0.0, dist));

    gl_FragColor = vec4(finalColor, strength);
}
`

// Custom materials using shaderMaterial (you might need to install @react-three/drei if not already)
const SimulationMaterial = new THREE.ShaderMaterial({
  vertexShader: simulationVertexShader,
  fragmentShader: simulationFragmentShader,
  uniforms: {
    uTexture: { value: null },
    uMouse: { value: new THREE.Vector3(0, 0, 0) },
    uTime: { value: 0 },
  },
});

const RenderMaterial = new THREE.ShaderMaterial({
  vertexShader: renderVertexShader,
  fragmentShader: renderFragmentShader,
  uniforms: {
    uPositions: { value: null },
    uPointSize: { value: 5.0 },
    uColor1: { value: new THREE.Color('#00f0ff') }, // Electric Cyan
    uColor2: { value: new THREE.Color('#a200ff') }, // Neon Purple
  },
  transparent: true,
  blending: THREE.AdditiveBlending,
  depthTest: false,
});

const CyberpunkParticles = () => {
  const size = 128; // Texture size (128x128 = 16384 particles)

  const { viewport, gl } = useThree();
  const mouse = useRef(new THREE.Vector3());

  // Create two FBOs for ping-pong buffering
  const fboA = useFBO(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.FloatType });
  const fboB = useFBO(size, size, { minFilter: THREE.NearestFilter, magFilter: THREE.NearestFilter, type: THREE.FloatType });

  const simMaterial = useRef(SimulationMaterial);
  const renderMaterial = useRef(RenderMaterial);

  // The simulation scene
  const simScene = useMemo(() => new THREE.Scene(), []);

  // Generate initial particle positions
  const initialPositions = useMemo(() => {
    const particles = new Float32Array(size * size * 4);
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        const index = (i + j * size) * 4;
        particles[index] = (Math.random() - 0.5) * 5;
        particles[index + 1] = (Math.random() - 0.5) * 5;
        particles[index + 2] = (Math.random() - 0.5) * 5;
        particles[index + 3] = 1.0;
      }
    }
    return new THREE.DataTexture(particles, size, size, THREE.RGBAFormat, THREE.FloatType);
  }, [size]);

  // Set initial texture for FBOs
  useEffect(() => {
    fboA.texture.image = initialPositions.image;
    fboB.texture.image = initialPositions.image;
  }, [initialPositions, fboA, fboB]);

  // Create the geometry for rendering points
  const pointGeometry = useMemo(() => {
    const geometry = new THREE.BufferGeometry();
    const positions = new Float32Array(size * size * 3);
    for (let i = 0; i < size; i++) {
      for (let j = 0; j < size; j++) {
        const index = (i + j * size) * 3;
        positions[index] = i / size;
        positions[index + 1] = j / size;
      }
    }
    geometry.setAttribute('position', new THREE.BufferAttribute(positions, 3));
    return geometry;
  }, [size]);

  let currentFBO = fboA;
  let nextFBO = fboB;

  useFrame((state) => {
    const { clock } = state;

    // Update mouse position
    mouse.current.x = (state.mouse.x * viewport.width) / 2;
    mouse.current.y = (state.mouse.y * viewport.height) / 2;

    // 1. Set render target to the next FBO
    gl.setRenderTarget(nextFBO);

    // 2. Render the simulation scene
    simMaterial.current.uniforms.uTexture.value = currentFBO.texture;
    simMaterial.current.uniforms.uMouse.value = mouse.current;
    simMaterial.current.uniforms.uTime.value = clock.elapsedTime;
    gl.render(simScene, state.camera);

    // 3. Set render target back to the screen
    gl.setRenderTarget(null);

    // 4. Update the render material with the new positions
    renderMaterial.current.uniforms.uPositions.value = nextFBO.texture;

    // 5. Swap FBOs for the next frame (ping-pong)
    [currentFBO, nextFBO] = [nextFBO, currentFBO];
  });

  return (
    <>
      {/* This is a full-screen quad that runs the simulation shader */}
      {createPortal(
        <mesh>
          <planeGeometry args={[2, 2]} />
          <primitive object={simMaterial.current} attach="material" />
        </mesh>,
        simScene
      )}
      {/* These are the points that are rendered to the screen */}
      <points geometry={pointGeometry}>
        <primitive object={renderMaterial.current} attach="material" />
      </points>
    </>
  );
};

export default CyberpunkParticles;

