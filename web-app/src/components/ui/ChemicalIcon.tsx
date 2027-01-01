interface ChemicalIconProps {
  chemicalId: string;
  colorHex: string;
  containerType?: string;
}

/**
 * Minh họa chai lọ / vật phẩm phòng thí nghiệm dạng SVG gọn nhẹ theo 6 khuôn vỏ chuẩn
 */
export function ChemicalIcon({ chemicalId, colorHex, containerType }: ChemicalIconProps) {
  switch (chemicalId) {
    case 'cuso4_aq':
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10 drop-shadow">
          <rect x="17" y="5" width="14" height="5" rx="2" fill="#e2e8f0" />
          <rect x="12" y="10" width="24" height="32" rx="6" fill="#2563eb" />
          <rect x="14" y="19" width="20" height="14" rx="2" fill="#f8fafc" />
          <text x="24" y="28" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#1e3a8a">
            CuSO4
          </text>
        </svg>
      );
    case 'naoh_aq':
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10 drop-shadow">
          <rect x="17" y="5" width="14" height="5" rx="2" fill="#cbd5e1" />
          <rect x="12" y="10" width="24" height="32" rx="5" fill="#f1f5f9" />
          <rect x="14" y="20" width="20" height="13" rx="2" fill="#dbeafe" />
          <text x="24" y="28.5" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#0f172a">
            NaOH
          </text>
        </svg>
      );
    case 'hcl_aq':
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10 drop-shadow">
          <rect x="20" y="4" width="8" height="7" rx="2" fill="#334155" />
          <path d="M16 14 L32 14 L34 40 Q34 43 31 43 L17 43 Q14 43 14 40 Z" fill="#451a03" />
          <rect x="16" y="22" width="16" height="12" rx="1.5" fill="#fef3c7" />
          <text x="24" y="30" textAnchor="middle" fontSize="7" fontWeight="700" fill="#78350f">
            HCl
          </text>
        </svg>
      );
    case 'vinegar_aq':
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10 drop-shadow">
          <rect x="20" y="4" width="8" height="5" rx="1.5" fill="#92400e" />
          <path d="M20 9 L28 9 L30 18 L34 24 L34 41 Q34 43 31 43 L17 43 Q14 43 14 41 L14 24 L18 18 Z" fill="#eab308" opacity="0.88" />
          <rect x="16" y="25" width="16" height="11" rx="1.5" fill="#fefce8" />
          <text x="24" y="32" textAnchor="middle" fontSize="5.5" fontWeight="700" fill="#854d0e">
            GIẤM
          </text>
        </svg>
      );
    case 'baking_soda_s':
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10 drop-shadow">
          <rect x="11" y="7" width="26" height="35" rx="3" fill="#ea580c" />
          <rect x="14" y="13" width="20" height="17" rx="2" fill="#fff7ed" />
          <text x="24" y="21" textAnchor="middle" fontSize="5.2" fontWeight="800" fill="#c2410c">
            BAKING
          </text>
          <text x="24" y="27.5" textAnchor="middle" fontSize="5.5" fontWeight="800" fill="#9a3412">
            SODA
          </text>
        </svg>
      );
    case 'coca_cola':
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10 drop-shadow">
          <ellipse cx="24" cy="9" rx="10" ry="2.5" fill="#cbd5e1" />
          <rect x="14" y="9" width="20" height="31" rx="3" fill="#dc2626" />
          <path d="M14 21 Q24 27 34 21" stroke="#ffffff" strokeWidth="2.2" fill="none" />
          <text x="24" y="33" textAnchor="middle" fontSize="5.5" fontWeight="800" fill="#ffffff">
            COLA
          </text>
        </svg>
      );
    case 'mentos_s':
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10 drop-shadow">
          <rect x="16" y="6" width="16" height="36" rx="7" fill="#0ea5e9" />
          <circle cx="24" cy="17" r="4.5" fill="#ffffff" />
          <circle cx="24" cy="28" r="4.5" fill="#e0f2fe" />
          <text x="24" y="38.5" textAnchor="middle" fontSize="4.6" fontWeight="800" fill="#ffffff">
            MINT
          </text>
        </svg>
      );
    case 'caoh2_aq':
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10 drop-shadow">
          <rect x="16" y="6" width="16" height="5" rx="2" fill="#94a3b8" />
          <rect x="12" y="11" width="24" height="31" rx="4" fill="#cbd5e1" opacity="0.85" />
          <rect x="13" y="22" width="22" height="18" rx="3" fill="#f8fafc" />
          <text x="24" y="33" textAnchor="middle" fontSize="5.8" fontWeight="700" fill="#334155">
            Ca(OH)2
          </text>
        </svg>
      );
    case 'litmus_paper':
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10 drop-shadow">
          <rect x="10" y="13" width="22" height="24" rx="2" fill="#fde047" transform="rotate(-12 21 25)" />
          <rect x="16" y="11" width="18" height="26" rx="2" fill="#a855f7" transform="rotate(8 25 24)" />
          <rect x="20" y="14" width="14" height="22" rx="1.5" fill="#ec4899" transform="rotate(20 27 25)" />
        </svg>
      );
    case 'water_l':
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10 drop-shadow">
          <rect x="19" y="5" width="10" height="5" rx="1.5" fill="#0284c7" />
          <rect x="14" y="11" width="20" height="31" rx="5" fill="#38bdf8" opacity="0.82" />
          <rect x="15" y="22" width="18" height="10" rx="1.5" fill="#ffffff" />
          <text x="24" y="29" textAnchor="middle" fontSize="6.5" fontWeight="700" fill="#0369a1">
            H2O
          </text>
        </svg>
      );
    case 'cu_s':
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10 drop-shadow">
          <polygon points="10,33 18,15 38,17 32,37" fill="#c86d3b" stroke="#fed7aa" strokeWidth="1.5" />
          <text x="24" y="29" textAnchor="middle" fontSize="8" fontWeight="800" fill="#fff7ed">
            Cu
          </text>
        </svg>
      );
    default:
      if (containerType === 'amber_dropper') {
        return (
          <svg viewBox="0 0 48 48" className="h-10 w-10 drop-shadow">
            <rect x="20" y="4" width="8" height="7" rx="2" fill="#334155" />
            <path d="M16 14 L32 14 L34 40 Q34 43 31 43 L17 43 Q14 43 14 40 Z" fill="#78350f" />
            <rect x="16" y="23" width="16" height="11" rx="1.5" fill="#fef3c7" />
          </svg>
        );
      }
      if (containerType === 'metal_dish') {
        return (
          <svg viewBox="0 0 48 48" className="h-10 w-10 drop-shadow">
            <ellipse cx="24" cy="31" rx="17" ry="7" fill="#cbd5e1" opacity="0.55" />
            <polygon points="13,29 20,19 29,21 26,31" fill={colorHex} stroke="#f8fafc" strokeWidth="1" />
            <polygon points="24,31 30,21 37,24 33,33" fill={colorHex} stroke="#f8fafc" strokeWidth="1" />
          </svg>
        );
      }
      if (containerType === 'plastic_jar') {
        return (
          <svg viewBox="0 0 48 48" className="h-10 w-10 drop-shadow">
            <rect x="14" y="6" width="20" height="6" rx="2" fill="#1d4ed8" />
            <rect x="11" y="12" width="26" height="30" rx="5" fill="#e2e8f0" />
            <rect x="14" y="21" width="20" height="16" rx="2" fill={colorHex} stroke="#94a3b8" strokeWidth="1" />
          </svg>
        );
      }
      if (containerType === 'indicator_dropper') {
        return (
          <svg viewBox="0 0 48 48" className="h-10 w-10 drop-shadow">
            <rect x="20" y="3" width="8" height="8" rx="3" fill="#dc2626" />
            <rect x="18" y="11" width="12" height="4" rx="1" fill="#f8fafc" />
            <rect x="15" y="15" width="18" height="27" rx="4" fill={colorHex} stroke="#cbd5e1" strokeWidth="1.5" />
          </svg>
        );
      }
      return (
        <svg viewBox="0 0 48 48" className="h-10 w-10 drop-shadow">
          <rect x="17" y="5" width="14" height="5" rx="2" fill="#cbd5e1" />
          <rect x="12" y="10" width="24" height="32" rx="5" fill="#e2e8f0" opacity="0.65" />
          <rect x="14" y="20" width="20" height="19" rx="3" fill={colorHex} opacity="0.88" />
        </svg>
      );
  }
}
