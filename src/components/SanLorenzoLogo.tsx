import React from 'react';

interface SanLorenzoLogoProps {
  className?: string;
}

/**
 * Minimal colonial bell tower (Iglesia de San Lorenzo, Tarija) framed by four
 * AR focus corners. Purely presentational.
 */
export const SanLorenzoLogo: React.FC<SanLorenzoLogoProps> = ({ className = '' }) => (
  <span
    className={`w-11 h-11 rounded-xl bg-gradient-to-br from-orange-500 to-orange-600 shadow-lg shadow-orange-500/20 flex items-center justify-center shrink-0 ${className}`}
  >
    <svg
      viewBox="0 0 32 32"
      className="w-7 h-7 text-white"
      fill="none"
      stroke="currentColor"
      strokeWidth={1.6}
      strokeLinecap="round"
      strokeLinejoin="round"
      role="img"
      aria-label="Torre de San Lorenzo"
    >
      {/* AR focus corners */}
      <path d="M3 8V3h5M24 3h5v5M29 24v5h-5M8 29H3v-5" strokeWidth={1.8} />
      {/* Cross */}
      <path d="M16 5v3.5M14.5 6.5h3" />
      {/* Dome */}
      <path d="M13 12a3 3 0 0 1 6 0" />
      {/* Belfry with arch */}
      <path d="M12.5 12h7v5h-7z" />
      <path d="M15 17v-2a1 1 0 0 1 2 0v2" />
      {/* Tower body */}
      <path d="M11.5 17h9v9h-9z" />
      {/* Door */}
      <path d="M14.5 26v-3a1.5 1.5 0 0 1 3 0v3" />
      {/* Base */}
      <path d="M9.5 26h13" />
    </svg>
  </span>
);
