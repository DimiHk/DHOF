import Link from "next/link"

import { Button } from "@/components/ui/button"

export default function NotFound() {
  return (
    <div className="flex min-h-[60vh] flex-col items-center justify-center gap-4 p-8 text-center">
      <div className="space-y-2">
        <h2 className="text-lg font-semibold">Page not found</h2>
        <p className="max-w-md text-sm text-muted-foreground">
          That route does not exist.
        </p>
      </div>

      <Button render={<Link href="/" />}>Back to the workspace</Button>
    </div>
  )
}
