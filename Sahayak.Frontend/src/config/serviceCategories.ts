import type { VisualIconName } from '../components/VisualIcon'

export const serviceCategories: { icon: VisualIconName; name: string; kannada: string; subtitle: string; kannadaSubtitle: string; items: string[] }[] = [
  { icon: 'bolt', name: 'Electrical', kannada: 'ಎಲೆಕ್ಟ್ರಿಕಲ್', subtitle: 'Repairs, wiring & installations', kannadaSubtitle: 'ವೈರಿಂಗ್, ದುರಸ್ತಿ ಮತ್ತು ಅಳವಡಿಕೆ', items: ['Electrical repairs', 'Wiring & installation', 'Lighting & fans'] },
  { icon: 'droplet', name: 'Plumbing', kannada: 'ಪ್ಲಂಬಿಂಗ್', subtitle: 'Leaks, fittings & maintenance', kannadaSubtitle: 'ಸೋರಿಕೆ, ಪೈಪ್ ಮತ್ತು ನಲ್ಲಿಗಳ ದುರಸ್ತಿ', items: ['Leak repairs', 'Tap & fitting installation', 'Bathroom plumbing'] },
  { icon: 'snow', name: 'AC & Appliance Repair', kannada: 'ಎಸಿ ಮತ್ತು ಉಪಕರಣ ರಿಪೇರಿ', subtitle: 'Service for everyday appliances', kannadaSubtitle: 'ಎಸಿ ಮತ್ತು ಗೃಹೋಪಯೋಗಿ ಉಪಕರಣಗಳ ಸೇವೆ', items: ['AC service', 'Refrigerator repair', 'Washing machine repair'] },
  { icon: 'clean', name: 'Home Cleaning', kannada: 'ಮನೆ ಸ್ವಚ್ಛತೆ', subtitle: 'A cleaner, more comfortable home', kannadaSubtitle: 'ಮನೆ ಸ್ವಚ್ಛತೆ ಮತ್ತು ನಿರ್ವಹಣೆ', items: ['Deep cleaning', 'Kitchen cleaning', 'Bathroom cleaning'] },
  { icon: 'tools', name: 'Carpentry', kannada: 'ಮರಗೆಲಸ', subtitle: 'Furniture, doors & woodwork', kannadaSubtitle: 'ಪೀಠೋಪಕರಣ, ಬಾಗಿಲು ಮತ್ತು ಮರಗೆಲಸ', items: ['Furniture repair', 'Door & lock work', 'Custom woodwork'] },
  { icon: 'paint', name: 'Painting & Home Maintenance', kannada: 'ಪೇಂಟಿಂಗ್ ಮತ್ತು ನಿರ್ವಹಣೆ', subtitle: 'Refresh and maintain your space', kannadaSubtitle: 'ಬಣ್ಣ ಹಚ್ಚುವುದು ಮತ್ತು ಮನೆ ನಿರ್ವಹಣೆ', items: ['Interior painting', 'Exterior painting', 'General maintenance'] },
  { icon: 'car', name: 'Vehicle Care', kannada: 'ವಾಹನ ಆರೈಕೆ', subtitle: 'Care and maintenance for vehicles', kannadaSubtitle: 'ವಾಹನಗಳ ಆರೈಕೆ ಮತ್ತು ನಿರ್ವಹಣೆ', items: ['Car wash', 'Two-wheeler care', 'Basic vehicle maintenance'] },
  { icon: 'leaf', name: 'Gardening', kannada: 'ತೋಟಗಾರಿಕೆ', subtitle: 'Garden care and upkeep', kannadaSubtitle: 'ತೋಟ ಮತ್ತು ಸಸ್ಯಗಳ ಆರೈಕೆ', items: ['Garden maintenance', 'Plant care', 'Lawn care'] },
  { icon: 'book', name: 'Education & Personal Assistance', kannada: 'ಶಿಕ್ಷಣ ಮತ್ತು ವೈಯಕ್ತಿಕ ಸಹಾಯ', subtitle: 'Learning and everyday support', kannadaSubtitle: 'ಕಲಿಕೆ ಮತ್ತು ದೈನಂದಿನ ವೈಯಕ್ತಿಕ ಸಹಾಯ', items: ['Home tutoring', 'Personal assistance', 'Everyday errands'] },
  { icon: 'box', name: 'Moving & Shifting', kannada: 'ಮನೆ ಬದಲಾವಣೆ', subtitle: 'Help with moving and relocation', kannadaSubtitle: 'ಮನೆ ಸ್ಥಳಾಂತರ ಮತ್ತು ಸಾಮಾನು ಸಾಗಣೆ', items: ['House shifting', 'Packing assistance', 'Loading & unloading'] }
]
