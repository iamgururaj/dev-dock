import { PiGithubLogo } from 'react-icons/pi'
import { Button } from '../ui/button'

export function GitHubRepositoryLink({ url, onOpen }: { url: string; onOpen: (url: string) => void }) {
  const repository = new URL(url).pathname.slice(1)
  return (
    <Button
      type="button"
      variant="link"
      size="icon-xs"
      className="cursor-pointer"
      title={repository}
      aria-label={`Open GitHub repository ${repository}`}
      onClick={() => onOpen(url)}
    >
      <PiGithubLogo />
    </Button>
  )
}
