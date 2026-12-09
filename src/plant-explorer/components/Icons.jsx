import React from 'react';

export function PipBuddy({ speaking = false, size = 56 }) {
  return (
    <svg
      width={size}
      height={size}
      viewBox="0 0 72 72"
      fill="none"
      xmlns="http://www.w3.org/2000/svg"
      className={`pip-buddy ${speaking ? 'pip-speaking' : ''}`}
      aria-hidden="true"
    >
      {/* Cute little sprout leaves on Pip's head */}
      <path
        d="M36 22C36 12 25 6 19 10C15 13 21 23 36 22Z"
        fill="#5CCB5F"
        stroke="#2E7D32"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      <path
        d="M36 22C36 11 48 6 54 11C57 14 50 23 36 22Z"
        fill="#7CE06E"
        stroke="#2E7D32"
        strokeWidth="2.4"
        strokeLinejoin="round"
      />
      {/* Friendly round seed-drop body */}
      <circle cx="36" cy="43" r="22" fill="#FFE082" stroke="#D98E32" strokeWidth="2.6" />
      <ellipse cx="30" cy="36" rx="5" ry="3" fill="#FFF3C4" opacity="0.8" />
      {/* Rosy cheeks */}
      <circle cx="24" cy="46" r="3.6" fill="#FF9E9E" opacity="0.7" />
      <circle cx="48" cy="46" r="3.6" fill="#FF9E9E" opacity="0.7" />
      {/* Happy eyes */}
      <circle cx="28" cy="41" r="2.8" fill="#3B2A1A" />
      <circle cx="44" cy="41" r="2.8" fill="#3B2A1A" />
      <circle cx="29" cy="40" r="1" fill="#FFFFFF" />
      <circle cx="45" cy="40" r="1" fill="#FFFFFF" />
      {/* Smile (opens softly when speaking) */}
      {speaking ? (
        <ellipse cx="36" cy="49.5" rx="4.5" ry="3.8" fill="#D84315" stroke="#3B2A1A" strokeWidth="1.8" />
      ) : (
        <path
          d="M30 48.5C32 52.5 40 52.5 42 48.5"
          stroke="#3B2A1A"
          strokeWidth="2.6"
          strokeLinecap="round"
        />
      )}
    </svg>
  );
}

export function PlantPartIcon({ partId, size = 24 }) {
  switch (partId) {
    case 'all':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <path d="M14 24V11" stroke="#388E3C" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M14 17C9 17 6 13 7 9C11 9 14 12 14 17Z" fill="#66BB6A" stroke="#2E7D32" strokeWidth="1.6" />
          <path d="M14 15C19 15 22 11 21 7C17 7 14 10 14 15Z" fill="#81C784" stroke="#2E7D32" strokeWidth="1.6" />
          <circle cx="14" cy="7" r="3.6" fill="#FFCA28" stroke="#E65100" strokeWidth="1.6" />
          <path d="M10 24C12 22 16 22 18 24" stroke="#8D5B3E" strokeWidth="2.4" strokeLinecap="round" />
        </svg>
      );
    case 'seed':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <path
            d="M14 5C18.5 9.5 21 14 21 17.5C21 21.3 17.8 24 14 24C10.2 24 7 21.3 7 17.5C7 14 9.5 9.5 14 5Z"
            fill="#E7A952"
            stroke="#9E5E16"
            strokeWidth="2"
          />
          <path d="M12.5 12C11.5 15 11.5 18.5 13 20.5" stroke="#FFF3D1" strokeWidth="2" strokeLinecap="round" />
        </svg>
      );
    case 'roots':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <path d="M14 4V11" stroke="#558B2F" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M14 10C14 16 11 20 7 24" stroke="#A16638" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M14 10C14 16 17 20 21 24" stroke="#A16638" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M14 10V24" stroke="#8D5524" strokeWidth="2.2" strokeLinecap="round" />
          <path d="M12 16L8 18" stroke="#A16638" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M16 17L20 19" stroke="#A16638" strokeWidth="1.8" strokeLinecap="round" />
        </svg>
      );
    case 'stem':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <path d="M14 24C14 17 13 11 15 4" stroke="#43A047" strokeWidth="4.2" strokeLinecap="round" />
          <path d="M14.2 18L19 14" stroke="#43A047" strokeWidth="2.6" strokeLinecap="round" />
          <path d="M13.8 13L9 9.5" stroke="#43A047" strokeWidth="2.6" strokeLinecap="round" />
          <circle cx="14.2" cy="15" r="1.4" fill="#4FC3F7" />
          <circle cx="14.6" cy="9" r="1.4" fill="#4FC3F7" />
        </svg>
      );
    case 'leaves':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <path
            d="M6 21C6 11 13 5 22 6C22 15 16 22 6 21Z"
            fill="#5CCB5F"
            stroke="#2E7D32"
            strokeWidth="2"
            strokeLinejoin="round"
          />
          <path d="M7 20L19 9" stroke="#2E7D32" strokeWidth="1.8" strokeLinecap="round" />
          <path d="M12 15L12 11" stroke="#2E7D32" strokeWidth="1.5" strokeLinecap="round" />
          <path d="M15 13L18 13" stroke="#2E7D32" strokeWidth="1.5" strokeLinecap="round" />
        </svg>
      );
    case 'bud':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <path d="M14 24V17" stroke="#388E3C" strokeWidth="2.5" strokeLinecap="round" />
          <path d="M14 6C17.5 9 18.5 13.5 14 17C9.5 13.5 10.5 9 14 6Z" fill="#FFD54F" stroke="#E08E0B" strokeWidth="1.8" />
          <path d="M9 14C9.5 17 11.5 19 14 19C16.5 19 18.5 17 19 14C17 16 15.5 16.5 14 16.5C12.5 16.5 11 16 9 14Z" fill="#66BB6A" stroke="#2E7D32" strokeWidth="1.6" />
        </svg>
      );
    case 'flower':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <circle cx="14" cy="7.5" r="4" fill="#FFD54F" stroke="#F59E0B" strokeWidth="1.5" />
          <circle cx="20.2" cy="12" r="4" fill="#FFD54F" stroke="#F59E0B" strokeWidth="1.5" />
          <circle cx="17.8" cy="19.2" r="4" fill="#FFD54F" stroke="#F59E0B" strokeWidth="1.5" />
          <circle cx="10.2" cy="19.2" r="4" fill="#FFD54F" stroke="#F59E0B" strokeWidth="1.5" />
          <circle cx="7.8" cy="12" r="4" fill="#FFD54F" stroke="#F59E0B" strokeWidth="1.5" />
          <circle cx="14" cy="14" r="4.2" fill="#FF8F00" stroke="#B45309" strokeWidth="1.5" />
        </svg>
      );
    case 'fruit':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <circle cx="14" cy="16" r="8.2" fill="#FF5252" stroke="#C62828" strokeWidth="2" />
          <path d="M11 8.5L14 10.5L17 8.5" stroke="#2E7D32" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round" />
          <path d="M14 5V9.5" stroke="#2E7D32" strokeWidth="2.2" strokeLinecap="round" />
          <ellipse cx="11" cy="13.5" rx="2" ry="1.2" transform="rotate(-30 11 13.5)" fill="#FFCDD2" />
        </svg>
      );
    case 'fruitSeeds':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <circle cx="14" cy="14.5" r="9" fill="#FF6B6B" stroke="#C62828" strokeWidth="2" />
          <circle cx="14" cy="14.5" r="6.2" fill="#FFCDD2" />
          <ellipse cx="11.5" cy="12.5" rx="1.4" ry="2.2" transform="rotate(-25 11.5 12.5)" fill="#E6A119" />
          <ellipse cx="16.5" cy="12.5" rx="1.4" ry="2.2" transform="rotate(25 16.5 12.5)" fill="#E6A119" />
          <ellipse cx="11.8" cy="17" rx="1.4" ry="2.2" transform="rotate(20 11.8 17)" fill="#E6A119" />
          <ellipse cx="16.2" cy="17" rx="1.4" ry="2.2" transform="rotate(-20 16.2 17)" fill="#E6A119" />
        </svg>
      );
    case 'underground':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <rect x="4" y="10" width="20" height="14" rx="3" fill="#A6744F" stroke="#6D4428" strokeWidth="2" />
          <path d="M4 10H24" stroke="#4CAF50" strokeWidth="3.2" strokeLinecap="round" />
          <path d="M14 10C14 15 11 18 8 21" stroke="#F3D5A5" strokeWidth="2" strokeLinecap="round" />
          <path d="M14 10C14 15 17 18 20 21" stroke="#F3D5A5" strokeWidth="2" strokeLinecap="round" />
          <circle cx="9.5" cy="15.5" r="1.5" fill="#4FC3F7" />
          <circle cx="18.5" cy="15" r="1.5" fill="#4FC3F7" />
        </svg>
      );
    case 'aboveground':
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <circle cx="20.5" cy="7.5" r="3.5" fill="#FFD54F" stroke="#F59E0B" strokeWidth="1.5" />
          <path d="M4 23H24" stroke="#66BB6A" strokeWidth="3" strokeLinecap="round" />
          <path d="M12 22V12" stroke="#388E3C" strokeWidth="2.4" strokeLinecap="round" />
          <path d="M12 16C8 16 6 13 7 10C10 10 12 12 12 16Z" fill="#66BB6A" />
          <circle cx="12" cy="9.5" r="3" fill="#FFCA28" />
        </svg>
      );
    default:
      return (
        <svg width={size} height={size} viewBox="0 0 28 28" fill="none">
          <circle cx="14" cy="14" r="9" fill="#66BB6A" />
        </svg>
      );
  }
}
