import leftTop from '../assets/landing-side/left-top.png';
import leftBottom from '../assets/landing-side/left-bottom.png';
import rightTop from '../assets/landing-side/right-top.png';
import rightBottom from '../assets/landing-side/right-bottom.png';

interface LandingSideCharactersProps {
  active: boolean;
  scale: number;
}

interface CharacterPlacement {
  id: string;
  src: string;
  side: 'left' | 'right';
  top: number;
  width: number;
  x: string;
  tilt: number;
}

const CHARACTER_LAYOUT: CharacterPlacement[] = [
  {
    id: 'left-top',
    src: leftTop,
    side: 'left',
    top: 90,
    width: 228,
    x: 'calc(50% - 810px)',
    tilt: -1.5,
  },
  {
    id: 'left-bottom',
    src: leftBottom,
    side: 'left',
    top: 360,
    width: 252,
    x: 'calc(50% - 804px)',
    tilt: -1.2,
  },
  {
    id: 'right-top',
    src: rightTop,
    side: 'right',
    top: 92,
    width: 218,
    x: 'calc(50% - 802px)',
    tilt: 1.2,
  },
  {
    id: 'right-bottom',
    src: rightBottom,
    side: 'right',
    top: 362,
    width: 224,
    x: 'calc(50% - 790px)',
    tilt: 0.9,
  },
];

export const LandingSideCharacters = ({ active, scale }: LandingSideCharactersProps) => {
  if (!active) return null;

  return (
    <div
      className="pointer-events-none absolute inset-0 z-[24] hidden overflow-visible min-[960px]:block"
      style={{
        transform: `scale(${scale})`,
        transformOrigin: 'top center',
      }}
      aria-hidden="true"
    >
      {CHARACTER_LAYOUT.map((character) => (
        <img
          key={character.id}
          src={character.src}
          alt=""
          className="absolute select-none"
          style={{
            top: `${character.top}px`,
            width: `${character.width}px`,
            transform: `rotate(${character.tilt}deg)`,
            [character.side]: character.x,
            filter:
              'drop-shadow(0 16px 44px rgba(0,0,0,0.64)) saturate(1.04) contrast(1.02)',
          }}
        />
      ))}
    </div>
  );
};

