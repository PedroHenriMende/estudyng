import type { CSSProperties } from 'react';

// Adapted from Yash Bavadiya's Loader set (MIT). See XEVRION-LICENSE.
export function AuthDots() {
  return <span className="auth-loader-dots" aria-hidden="true">{[0,1,2].map(index=>
    <span key={index} style={{'--loader-delay':`${-.5*index}s`,'--loader-slot':`${14*index}px`} as CSSProperties}><i/></span>
  )}</span>;
}

export function AuthLoadingBar() {
  return <span className="auth-loader-track" aria-hidden="true"><i/></span>;
}
