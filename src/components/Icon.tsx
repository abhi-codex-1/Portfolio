const shapes = {
  code: <path d="M8 7l-5 5 5 5M16 7l5 5-5 5M13.500 5l-3 14" />,
  team: <><circle cx="8.500" cy="8.500" r="3.500" /><path d="M2 20c0-3.600 2.900-6 6.500-6s6.500 2.400 6.500 6M15.500 5.300a3.500 3.500 0 010 6.400M18 14.500c2.400.8 4 2.800 4 5.500" /></>,
  mic: <><rect x="9" y="3" width="6" height="11" rx="3" /><path d="M5 11.500a7 7 0 0014 0M12 18.500V21" /></>,
  camera: <><path d="M3 8.500A1.500 1.500 0 014.500 7H8l1.500-2.500h5L16 7h3.500A1.500 1.500 0 0121 8.500v9a1.500 1.500 0 01-1.500 1.500h-15A1.500 1.500 0 013 17.500z" /><circle cx="12" cy="13" r="3.500" /></>,
};

export function Icon({ name }: { name: keyof typeof shapes }) {
  return <svg viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2.200" strokeLinecap="round" strokeLinejoin="round" aria-hidden="true">{shapes[name]}</svg>;
}
