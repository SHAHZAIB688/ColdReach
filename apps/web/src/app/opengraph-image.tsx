import { ImageResponse } from 'next/og';

export const size = { width: 1200, height: 630 };
export const contentType = 'image/png';

export default function OpenGraphImage() {
  return new ImageResponse(
    (
      <div
        style={{
          width: '100%',
          height: '100%',
          display: 'flex',
          flexDirection: 'column',
          justifyContent: 'space-between',
          background: '#0e1730',
          color: '#f4f7fb',
          padding: '72px',
          fontFamily: 'sans-serif',
        }}
      >
        <div style={{ fontSize: 28, letterSpacing: 4 }}>COLDREACH</div>
        <div style={{ fontSize: 64, lineHeight: 1.1, maxWidth: 860 }}>
          Organize leads. Send the sequence you wrote.
        </div>
      </div>
    ),
    size,
  );
}
