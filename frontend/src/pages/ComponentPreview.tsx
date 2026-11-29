import { ArrowLeft, CheckCircle2, FileText, Layers3, Palette } from "lucide-react"

import ThemeSelector from "../components/ThemeSelector"
import { Badge } from "../components/ui/badge"
import { Button } from "../components/ui/button"
import {
  Card,
  CardAction,
  CardContent,
  CardDescription,
  CardFooter,
  CardHeader,
  CardTitle,
} from "../components/ui/card"
import { useTheme } from "../context/ThemeContext"

export default function ComponentPreview() {
  const { theme, customPalette } = useTheme()

  return (
    <main className="min-h-screen bg-background p-6 text-foreground md:p-10">
      <div className="mx-auto max-w-6xl space-y-8">
        <header className="flex flex-col gap-6 rounded-xl border border-border bg-card p-6 shadow-sm md:flex-row md:items-center md:justify-between">
          <div className="space-y-2">
            <div className="flex items-center gap-2 text-primary">
              <Layers3 size={22} />
              <span className="text-sm font-semibold uppercase tracking-wider">
                KnowledgeHub UI Preview
              </span>
            </div>

            <h1 className="text-3xl font-bold tracking-tight">
              Component Library
            </h1>

            <p className="max-w-xl text-sm text-muted-foreground">
              Previewing shadcn/ui components with the existing KnowledgeHub
              theme system.
            </p>
          </div>

          <Button variant="outline" asChild>
            <a href="/">
              <ArrowLeft />
              Back to KnowledgeHub
            </a>
          </Button>
        </header>

        <section className="rounded-xl border border-border bg-card p-6 shadow-sm">
          <div className="mb-5 flex items-center gap-2">
            <Palette className="text-primary" size={20} />
            <h2 className="text-lg font-semibold">Appearance and themes</h2>
          </div>

          <div className="flex flex-col gap-5 md:flex-row md:items-center md:justify-between">
            <div>
              <p className="text-sm text-muted-foreground">
                Active standard theme
              </p>
              <p className="mt-1 text-lg font-semibold capitalize">
                {customPalette ? customPalette.name : theme}
              </p>
              {customPalette && (
                <p className="mt-1 text-xs text-muted-foreground">
                  Custom palette · {customPalette.mode} mode
                </p>
              )}
            </div>

            <ThemeSelector />
          </div>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Buttons</h2>
            <p className="text-sm text-muted-foreground">
              Available button variants and sizes.
            </p>
          </div>

          <Card>
            <CardContent className="flex flex-wrap items-center gap-3 pt-6">
              <Button>Default</Button>
              <Button variant="secondary">Secondary</Button>
              <Button variant="outline">Outline</Button>
              <Button variant="ghost">Ghost</Button>
              <Button variant="destructive">Destructive</Button>
              <Button variant="link">Link</Button>
              <Button size="sm">Small</Button>
              <Button size="lg">Large</Button>
              <Button size="icon" aria-label="Add item">
                <Layers3 />
              </Button>
            </CardContent>
          </Card>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Badges</h2>
            <p className="text-sm text-muted-foreground">
              Status indicators for portal modules and records.
            </p>
          </div>

          <Card>
            <CardContent className="flex flex-wrap items-center gap-3 pt-6">
              <Badge>Default</Badge>
              <Badge variant="secondary">In progress</Badge>
              <Badge variant="outline">Pending</Badge>
              <Badge variant="destructive">Rejected</Badge>
              <Badge variant="ghost">Draft</Badge>
              <Badge variant="link">View details</Badge>
            </CardContent>
          </Card>
        </section>

        <section className="space-y-4">
          <div>
            <h2 className="text-xl font-semibold">Cards</h2>
            <p className="text-sm text-muted-foreground">
              Example cards using the KnowledgeHub semantic theme colours.
            </p>
          </div>

          <div className="grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <FileText size={18} className="text-primary" />
                  Knowledge Resources
                </CardTitle>
                <CardDescription>
                  Document activity overview
                </CardDescription>
                <CardAction>
                  <Badge variant="secondary">Active</Badge>
                </CardAction>
              </CardHeader>

              <CardContent>
                <p className="text-3xl font-bold">128</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Available documents
                </p>
              </CardContent>

              <CardFooter className="border-t border-border">
                <Button variant="outline" size="sm">
                  View resources
                </Button>
              </CardFooter>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle className="flex items-center gap-2">
                  <CheckCircle2 size={18} className="text-primary" />
                  Resolved Tickets
                </CardTitle>
                <CardDescription>
                  Support activity overview
                </CardDescription>
                <CardAction>
                  <Badge>Completed</Badge>
                </CardAction>
              </CardHeader>

              <CardContent>
                <p className="text-3xl font-bold">36</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Tickets resolved
                </p>
              </CardContent>

              <CardFooter className="border-t border-border">
                <Button variant="secondary" size="sm">
                  View tickets
                </Button>
              </CardFooter>
            </Card>

            <Card>
              <CardHeader>
                <CardTitle>Pending Approvals</CardTitle>
                <CardDescription>
                  Items awaiting administrator review
                </CardDescription>
                <CardAction>
                  <Badge variant="outline">Pending</Badge>
                </CardAction>
              </CardHeader>

              <CardContent>
                <p className="text-3xl font-bold">08</p>
                <p className="mt-1 text-sm text-muted-foreground">
                  Require attention
                </p>
              </CardContent>

              <CardFooter className="border-t border-border">
                <Button variant="outline" size="sm">
                  Review items
                </Button>
              </CardFooter>
            </Card>
          </div>
        </section>

        <footer className="border-t border-border pt-5 text-center text-xs text-muted-foreground">
          Development preview only · Existing KnowledgeHub pages are unchanged
        </footer>
      </div>
    </main>
  )
}
