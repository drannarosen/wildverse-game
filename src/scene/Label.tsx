import { useMemo } from 'react';
import { CanvasTexture, SRGBColorSpace } from 'three';
import { useDisposed } from './useDisposed';

const PIXELS = 160;
const FONT = `700 ${PIXELS * 0.72}px ui-rounded, "SF Pro Rounded", "Arial Rounded MT Bold", system-ui, sans-serif`;

/** A word or number with a soft shadow. Its canvas is used again when the words change. */
class Words {
  private readonly canvas = document.createElement('canvas');
  readonly texture = new CanvasTexture(this.canvas);
  constructor() {
    this.texture.colorSpace = SRGBColorSpace;
    this.texture.anisotropy = 4;
  }
  /** How wide they are, beside their height. */
  write(text: string): number {
    const { canvas, texture } = this;
    const pen = canvas.getContext('2d');
    if (!pen) throw new Error('This browser cannot draw text on a canvas');
    pen.font = FONT;
    // A new width also wipes the canvas.
    canvas.width = Math.ceil(pen.measureText(text).width) + PIXELS * 0.5;
    canvas.height = PIXELS;
    pen.font = FONT;
    pen.textAlign = 'center';
    pen.textBaseline = 'middle';
    pen.shadowColor = 'rgba(20, 4, 0, 0.95)';
    pen.shadowBlur = PIXELS * 0.09;
    pen.fillStyle = '#ffffff';
    // Twice, so the shadow is dark enough to read over a bright star.
    pen.fillText(text, canvas.width / 2, PIXELS / 2);
    pen.fillText(text, canvas.width / 2, PIXELS / 2);
    // The graphics chip cannot change the size of a picture that it has.
    texture.dispose();
    texture.needsUpdate = true;
    return canvas.width / PIXELS;
  }
}

type Props = {
  text: string;
  size: number;
  position?: [number, number, number];
  color?: string;
  opacity?: number;
};

export function Label({ text, size, position = [0, 0, 0], color = '#fff6ee', opacity = 1 }: Props) {
  const words = useMemo(() => new Words(), []);
  const aspect = useMemo(() => words.write(text), [words, text]);
  useDisposed(words.texture);
  return (
    <mesh position={position} raycast={() => null} renderOrder={5}>
      <planeGeometry args={[size * aspect, size]} />
      <meshBasicMaterial
        map={words.texture}
        color={color}
        opacity={opacity}
        transparent
        depthTest={false}
        depthWrite={false}
        toneMapped={false}
      />
    </mesh>
  );
}
