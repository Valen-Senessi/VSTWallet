import logo from '../assets/logo.webp' // Vite lo copia a la versión publicada y devuelve su URL

export function Logo({ size }: { size: number }) {
  return <img className="logo" src={logo} alt="VSTWallet" width={size} height={size} />
}
