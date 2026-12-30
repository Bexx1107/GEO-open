import React from 'react';

export function ChatGptLogo({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="#10a37f" role="img" aria-label="ChatGPT Search">
      <path d="M22.2819 9.8211a5.9847 5.9847 0 0 0-.5157-4.9108 6.0462 6.0462 0 0 0-6.5098-2.9A6.0651 6.0651 0 0 0 4.9807 4.1818a5.9847 5.9847 0 0 0-3.9977 2.9 6.0462 6.0462 0 0 0 .7427 7.0966 5.98 5.98 0 0 0 .511 4.9107 6.051 6.051 0 0 0 6.5146 2.9001A5.9847 5.9847 0 0 0 13.2599 24a6.0557 6.0557 0 0 0 5.7718-4.2058 5.9894 5.9894 0 0 0 3.9977-2.9001 6.0557 6.0557 0 0 0-.7475-7.0729zm-9.022 12.6081a4.4755 4.4755 0 0 1-2.8764-1.0408l.1419-.0804 4.7783-2.7582a.7948.7948 0 0 0 .3927-.6813v-6.7369l2.02 1.1686a.071.071 0 0 1 .038.052v5.5826a4.504 4.504 0 0 1-4.4945 4.4944zm-9.6607-4.1254a4.4708 4.4708 0 0 1-.5346-3.0137l.142.0852 4.783 2.7582a.7712.7712 0 0 0 .7806 0l5.8428-3.3685v2.3324a.0804.0804 0 0 1-.0332.0615L9.74 19.9502a4.4992 4.4992 0 0 1-6.1408-1.6464zM2.3408 7.8956a4.485 4.485 0 0 1 2.3655-1.9728V11.6a.7664.7664 0 0 0 .3879.6765l5.8144 3.3543-2.0201 1.1685a.0757.0757 0 0 1-.071 0l-4.8303-2.7865A4.504 4.504 0 0 1 2.3408 7.872zm16.5963 3.8558L13.1038 8.364 15.1192 7.2a.0757.0757 0 0 1 .071 0l4.8303 2.7913a4.4944 4.4944 0 0 1-.6765 8.1042v-5.6772a.79.79 0 0 0-.407-.6667zm2.0107-3.0231l-.142-.0852-4.7735-2.7818a.7759.7759 0 0 0-.7854 0L9.409 9.2297V6.8974a.0662.0662 0 0 1 .0284-.0615l4.8303-2.7866a4.4992 4.4992 0 0 1 6.6802 4.66zM8.3065 12.863l-2.02-1.1638a.0804.0804 0 0 1-.038-.0567V6.0742a4.4992 4.4992 0 0 1 7.3757-3.4537l-.142.0805L8.704 5.459a.7948.7948 0 0 0-.3927.6813zm1.0976-2.3654l2.602-1.4998 2.6069 1.4998v2.9994l-2.5974 1.4997-2.6067-1.4997Z" />
    </svg>
  );
}

export function GeminiLogo({ className = 'w-4 h-4' }: { className?: string }) {
  const id = React.useId();
  const gradId = `gemini-brand-grad-${id.replace(/:/g, '')}`;
  return (
    <svg className={className} viewBox="0 0 24 24" role="img" aria-label="Google Gemini">
      <defs>
        <linearGradient id={gradId} x1="0%" y1="0%" x2="100%" y2="100%">
          <stop offset="0%" stopColor="#1ba1e3" />
          <stop offset="50%" stopColor="#5b6cf9" />
          <stop offset="100%" stopColor="#9b72cb" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${gradId})`}
        d="M11.04 19.32Q12 21.51 12 24q0-2.49.93-4.68.96-2.19 2.58-3.81t3.81-2.55Q21.51 12 24 12q-2.49 0-4.68-.93a12.3 12.3 0 0 1-3.81-2.58 12.3 12.3 0 0 1-2.58-3.81Q12 2.49 12 0q0 2.49-.96 4.68-.93 2.19-2.55 3.81a12.3 12.3 0 0 1-3.81 2.58Q2.49 12 0 12q2.49 0 4.68.96 2.19.93 3.81 2.55t2.55 3.81"
      />
    </svg>
  );
}

export function PerplexityLogo({ className = 'w-4 h-4' }: { className?: string }) {
  return (
    <svg className={className} viewBox="0 0 24 24" fill="#20808D" role="img" aria-label="Perplexity Sonar">
      <path d="M22.3977 7.0896h-2.3106V.0676l-7.5094 6.3542V.1577h-1.1554v6.1966L4.4904 0v7.0896H1.6023v10.3976h2.8882V24l6.932-6.3591v6.2005h1.1554v-6.0469l6.9318 6.1807v-6.4879h2.8882V7.0896zm-3.4657-4.531v4.531h-5.355l5.355-4.531zm-13.2862.0676 4.8691 4.4634H5.6458V2.6262zM2.7576 16.332V8.245h7.8476l-6.1149 6.1147v1.9723H2.7576zm2.8882 5.0404v-3.8852h.0001v-2.6488l5.7763-5.7764v7.0111l-5.7764 5.2993zm12.7086.0248-5.7766-5.1509V9.0618l5.7766 5.7766v6.5588zm2.8882-5.0652h-1.733v-1.9723L13.3948 8.245h7.8478v8.087z" />
    </svg>
  );
}

export function CopilotLogo({ className = 'w-4 h-4' }: { className?: string }) {
  const id = React.useId();
  const cleanId = id.replace(/:/g, '');
  const rg1 = `copilot-brand-rg1-${cleanId}`;
  const lg1 = `copilot-brand-lg1-${cleanId}`;
  const rg2 = `copilot-brand-rg2-${cleanId}`;
  const lg2 = `copilot-brand-lg2-${cleanId}`;
  return (
    <svg className={className} viewBox="-1 15 513 481" role="img" aria-label="Microsoft Copilot">
      <defs>
        <radialGradient
          id={rg1}
          cx="987.21"
          cy="1216.02"
          fx="987.21"
          fy="1216.02"
          r="2"
          gradientTransform="translate(-402710.6509 -405348.4949) rotate(116.7194) scale(232.2644 -445.8898) skewX(-9.7245)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset=".25" stopColor="#109df2" />
          <stop offset=".72" stopColor="#aad445" />
          <stop offset=".97" stopColor="#ffd400" />
        </radialGradient>
        <linearGradient
          id={lg1}
          x1="175.87"
          y1="498.29"
          x2="173.86"
          y2="137.69"
          gradientTransform="translate(0 514) scale(1 -1)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset="0" stopColor="#3dcbff" />
          <stop offset=".25" stopColor="#0588f7" stopOpacity="0" />
        </linearGradient>
        <radialGradient
          id={rg2}
          cx="987.17"
          cy="1215.84"
          fx="987.17"
          fy="1215.84"
          r="2"
          gradientTransform="translate(-214974.3479 -373904.6811) rotate(116.0466) scale(242.0348 -294.2735) skewX(.4853)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset=".07" stopColor="#8c48ff" />
          <stop offset=".5" stopColor="#f2598a" />
          <stop offset=".9" stopColor="#ffb152" />
        </radialGradient>
        <linearGradient
          id={lg2}
          x1="337.55"
          y1="400.48"
          x2="337.35"
          y2="302.27"
          gradientTransform="translate(0 514) scale(1 -1)"
          gradientUnits="userSpaceOnUse"
        >
          <stop offset=".06" stopColor="#f8adfa" />
          <stop offset=".71" stopColor="#a86edd" stopOpacity="0" />
        </linearGradient>
      </defs>
      <path
        fill={`url(#${rg1})`}
        d="M347.3,115.17l-5.16,20.63h-49.62c-36.77,0-68.82,25.03-77.74,60.7l-44.92,179.7h-89.69c-52.13,0-90.38-48.99-77.74-99.57L47.46,96.53C59.35,48.97,102.08,15.6,151.11,15.6h118.45c52.13,0,90.38,48.99,77.74,99.57Z"
      />
      <path
        fill={`url(#${lg1})`}
        d="M347.3,115.17l-5.16,20.63h-49.62c-36.77,0-68.82,25.03-77.74,60.7l-44.92,179.7h-89.69c-52.13,0-90.38-48.99-77.74-99.57L47.46,96.53C59.35,48.97,102.08,15.6,151.11,15.6h118.45c52.13,0,90.38,48.99,77.74,99.57Z"
      />
      <path
        fill={`url(#${rg2})`}
        d="M164.7,396.83l5.16-20.63h49.62c36.77,0,68.82-25.03,77.74-60.7l44.92-179.7h89.69c52.13,0,90.38,48.99,77.74,99.57l-45.02,180.1c-11.89,47.56-54.63,80.93-103.66,80.93h-118.45c-52.13,0-90.38-48.99-77.74-99.57Z"
      />
      <path
        fill={`url(#${lg2})`}
        d="M164.7,396.83l5.16-20.63h49.62c36.77,0,68.82-25.03,77.74-60.7l44.92-179.7h89.69c52.13,0,90.38,48.99,77.74,99.57l-45.02,180.1c-11.89,47.56-54.63,80.93-103.66,80.93h-118.45c-52.13,0-90.38-48.99-77.74-99.57Z"
      />
    </svg>
  );
}
