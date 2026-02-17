
import React, { useRef, useEffect, useState } from 'react';
import * as THREE from 'three';

export default function Spectral3D({ selectedRegion, crosshairPosition }) {
  const mountRef = useRef(null);
  const sceneRef = useRef(null);
  const rendererRef = useRef(null);
  const frameRef = useRef(null);

  useEffect(() => {
    // Check if window is defined and mountRef is available for client-side rendering
    if (!mountRef.current || typeof window === 'undefined') return;

    // Scene setup
    const scene = new THREE.Scene();
    scene.background = new THREE.Color(0x111827);
    sceneRef.current = scene;

    // Camera setup
    const camera = new THREE.PerspectiveCamera(
      75,
      mountRef.current.clientWidth / mountRef.current.clientHeight,
      0.1,
      1000
    );
    camera.position.set(5, 5, 5);
    camera.lookAt(0, 0, 0);

    // Renderer setup
    const renderer = new THREE.WebGLRenderer({ antialias: true });
    renderer.setSize(mountRef.current.clientWidth, mountRef.current.clientHeight);
    renderer.shadowMap.enabled = true;
    renderer.shadowMap.type = THREE.PCFSoftShadowMap;
    rendererRef.current = renderer;

    mountRef.current.appendChild(renderer.domElement);

    // Lighting
    const ambientLight = new THREE.AmbientLight(0x404040, 0.6);
    scene.add(ambientLight);

    const directionalLight = new THREE.DirectionalLight(0xffffff, 0.8);
    directionalLight.position.set(10, 10, 5);
    directionalLight.castShadow = true;
    scene.add(directionalLight);

    // Generate 3D spectral data
    const spectralData = generateSpectral3DData();
    
    // Create 3D surface
    createSpectralSurface(scene, spectralData);
    
    // Create axes
    createAxes(scene);

    // Animation loop
    const animate = () => {
      frameRef.current = requestAnimationFrame(animate);
      
      // Rotate the scene slowly
      scene.rotation.y += 0.005;
      
      renderer.render(scene, camera);
    };
    animate();

    // Handle resize
    const handleResize = () => {
      // Use rendererRef.current as renderer might not be available in cleanup
      if (!mountRef.current || !rendererRef.current || !camera) return;
      
      const width = mountRef.current.clientWidth;
      const height = mountRef.current.clientHeight;
      
      camera.aspect = width / height;
      camera.updateProjectionMatrix();
      rendererRef.current.setSize(width, height);
    };

    // Add event listener to the global window object
    window.addEventListener('resize', handleResize);

    // Cleanup
    return () => {
      if (frameRef.current) {
        cancelAnimationFrame(frameRef.current);
      }
      // Remove event listener from the global window object
      window.removeEventListener('resize', handleResize);
      // Check if mountRef.current and renderer.domElement exist before trying to remove
      if (mountRef.current && rendererRef.current && rendererRef.current.domElement) {
        mountRef.current.removeChild(rendererRef.current.domElement);
      }
      // Dispose of renderer resources
      if (rendererRef.current) {
        rendererRef.current.dispose();
      }
    };
  }, [selectedRegion]); // Dependencies for useEffect

  const generateSpectral3DData = () => {
    const data = [];
    const bands = ['g', 'r', 'i', 'z', 'y'];
    const wavelengths = [481, 617, 752, 866, 962];
    
    for (let i = 0; i < bands.length; i++) {
      for (let j = 0; j < 20; j++) {
        const time = j / 19;
        const flux = Math.random() * 50 + 20 + Math.sin(time * Math.PI * 4) * 10;
        data.push({
          wavelength: wavelengths[i],
          time: time * 10,
          flux: flux,
          band: bands[i]
        });
      }
    }
    return data;
  };

  const createSpectralSurface = (scene, data) => {
    // Create points for the 3D plot
    const geometry = new THREE.BufferGeometry();
    const positions = [];
    const colors = [];
    
    const colorMap = {
      'g': new THREE.Color(0x00ff00),
      'r': new THREE.Color(0xff0000),
      'i': new THREE.Color(0xff8000),
      'z': new THREE.Color(0xcc0000),
      'y': new THREE.Color(0x8000ff)
    };

    data.forEach(point => {
      // Normalize coordinates
      const x = (point.wavelength - 481) / (962 - 481) * 4 - 2;
      const y = point.flux / 80 * 3;
      const z = point.time / 10 * 4 - 2;
      
      positions.push(x, y, z);
      
      const color = colorMap[point.band] || new THREE.Color(0xffffff);
      colors.push(color.r, color.g, color.b);
    });

    geometry.setAttribute('position', new THREE.Float32BufferAttribute(positions, 3));
    geometry.setAttribute('color', new THREE.Float32BufferAttribute(colors, 3));

    // Create points
    const pointsMaterial = new THREE.PointsMaterial({
      size: 0.1,
      vertexColors: true,
      transparent: true,
      opacity: 0.8
    });
    
    const points = new THREE.Points(geometry, pointsMaterial);
    scene.add(points);

    // Create connecting lines for each band
    Object.keys(colorMap).forEach(band => {
      const bandData = data.filter(d => d.band === band);
      const lineGeometry = new THREE.BufferGeometry();
      const linePositions = [];
      
      // Sort bandData by time to ensure lines connect points in sequence
      bandData.sort((a, b) => a.time - b.time);

      bandData.forEach(point => {
        const x = (point.wavelength - 481) / (962 - 481) * 4 - 2;
        const y = point.flux / 80 * 3;
        const z = point.time / 10 * 4 - 2;
        linePositions.push(x, y, z);
      });
      
      if (linePositions.length > 0) { // Only create line if there are points
        lineGeometry.setAttribute('position', new THREE.Float32BufferAttribute(linePositions, 3));
        
        const lineMaterial = new THREE.LineBasicMaterial({
          color: colorMap[band],
          transparent: true,
          opacity: 0.6
        });
        
        const line = new THREE.Line(lineGeometry, lineMaterial);
        scene.add(line);
      }
    });
  };

  const createAxes = (scene) => {
    // X-axis (Wavelength)
    const xGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-2, -1, -2),
      new THREE.Vector3(2, -1, -2)
    ]);
    const xMaterial = new THREE.LineBasicMaterial({ color: 0xff0000 });
    const xAxis = new THREE.Line(xGeometry, xMaterial);
    scene.add(xAxis);

    // Y-axis (Flux)
    const yGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-2, -1, -2),
      new THREE.Vector3(-2, 3, -2)
    ]);
    const yMaterial = new THREE.LineBasicMaterial({ color: 0x00ff00 });
    const yAxis = new THREE.Line(yGeometry, yMaterial);
    scene.add(yAxis);

    // Z-axis (Time)
    const zGeometry = new THREE.BufferGeometry().setFromPoints([
      new THREE.Vector3(-2, -1, -2),
      new THREE.Vector3(-2, -1, 2)
    ]);
    const zMaterial = new THREE.LineBasicMaterial({ color: 0x0000ff });
    const zAxis = new THREE.Line(zGeometry, zMaterial);
    scene.add(zAxis);
  };

  return (
    <div className="w-full h-full bg-gray-900 relative">
      <div ref={mountRef} className="w-full h-full" />
      <div className="absolute bottom-2 left-2 text-xs text-gray-400">
        <div>Red: Wavelength | Green: Flux | Blue: Time</div>
      </div>
    </div>
  );
}
