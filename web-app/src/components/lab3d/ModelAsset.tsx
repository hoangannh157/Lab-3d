import { useGLTF } from '@react-three/drei';
import { Component, type ReactNode, Suspense, useMemo } from 'react';
import * as THREE from 'three';

interface ModelAssetProps {
  /** Đường dẫn tương đối tới file .glb trong public/models/ (vd: "/models/beaker.glb") */
  url?: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  castShadow?: boolean;
  receiveShadow?: boolean;
  /** Procedural geometry hiện tại dùng làm fallback tự động nếu chưa có file .glb */
  fallback: ReactNode;
}

interface ErrorBoundaryProps {
  fallback: ReactNode;
  children: ReactNode;
}

interface ErrorBoundaryState {
  hasError: boolean;
}

class ModelErrorBoundary extends Component<ErrorBoundaryProps, ErrorBoundaryState> {
  state: ErrorBoundaryState = { hasError: false };

  static getDerivedStateFromError(): ErrorBoundaryState {
    return { hasError: true };
  }

  render() {
    if (this.state.hasError) {
      return this.props.fallback;
    }
    return this.props.children;
  }
}

function LoadedGltfMesh({
  url,
  position,
  rotation,
  scale,
  castShadow = true,
  receiveShadow = true,
}: {
  url: string;
  position?: [number, number, number];
  rotation?: [number, number, number];
  scale?: number | [number, number, number];
  castShadow?: boolean;
  receiveShadow?: boolean;
}) {
  // Hỗ trợ tự động giải nén Draco qua bộ decoder CDN chuẩn của drei (useDraco = true)
  const { scene } = useGLTF(url, true);

  const cloned = useMemo(() => {
    const copy = scene.clone(true);
    copy.traverse((child) => {
      if ((child as THREE.Mesh).isMesh) {
        const mesh = child as THREE.Mesh;
        mesh.castShadow = castShadow;
        mesh.receiveShadow = receiveShadow;
      }
    });
    return copy;
  }, [scene, castShadow, receiveShadow]);

  return (
    <primitive
      object={cloned}
      position={position}
      rotation={rotation}
      scale={scale}
    />
  );
}

/**
 * Wrapper nạp model .glb nén Draco an toàn cho LabX 3D.
 * Chỉ cần thả file `.glb` vào `web-app/public/models/<ten>.glb` và truyền `url="/models/<ten>.glb"`.
 * Nếu file chưa tồn tại hoặc đang tải, tự động fallback về procedural 3D geometry mà không làm vỡ scene.
 */
export function ModelAsset({
  url,
  position,
  rotation,
  scale,
  castShadow,
  receiveShadow,
  fallback,
}: ModelAssetProps) {
  if (!url) {
    return <>{fallback}</>;
  }

  return (
    <ModelErrorBoundary fallback={fallback}>
      <Suspense fallback={fallback}>
        <LoadedGltfMesh
          url={url}
          position={position}
          rotation={rotation}
          scale={scale}
          castShadow={castShadow}
          receiveShadow={receiveShadow}
        />
      </Suspense>
    </ModelErrorBoundary>
  );
}
