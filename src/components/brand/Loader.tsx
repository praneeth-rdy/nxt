import chevrons from '@brand/animation/nxt-loader-chevrons.svg?url'

export function Loader({ className }: { className?: string }) {
  return <img src={chevrons} alt="Loading" className={className} />
}
