'use client';

import { useState } from 'react';

import { useTheme } from 'next-themes';

import { Monitor, Moon, Sun } from 'lucide-react';

import {
  Button,
  DropdownMenu,
  DropdownMenuContent,
  DropdownMenuRadioGroup,
  DropdownMenuRadioItem,
  DropdownMenuTrigger,
  Hint,
} from '@/components/ui';

const THEMES = [
  { value: 'light', label: 'Light', icon: Sun },
  { value: 'dark', label: 'Dark', icon: Moon },
  { value: 'system', label: 'System', icon: Monitor },
] as const;

export function ThemeToggle() {
  const { theme, setTheme } = useTheme();
  const [open, setOpen] = useState(false);

  return (
    <DropdownMenu modal={false} open={open} onOpenChange={setOpen}>
      <Hint label="Change theme" side="bottom" disabled={open}>
        <DropdownMenuTrigger asChild>
          <Button
            variant="ghost"
            size="icon"
            aria-label="Change theme"
            className="relative"
          >
            <Sun
              aria-hidden="true"
              className="scale-100 rotate-0 transition-transform duration-300 dark:scale-0 dark:-rotate-90"
            />

            <Moon
              aria-hidden="true"
              className="absolute scale-0 rotate-90 transition-transform duration-300 dark:scale-100 dark:rotate-0"
            />
          </Button>
        </DropdownMenuTrigger>
      </Hint>

      <DropdownMenuContent align="end" className="min-w-36">
        <DropdownMenuRadioGroup value={theme} onValueChange={setTheme}>
          {THEMES.map(({ value, label, icon: Icon }) => (
            <DropdownMenuRadioItem key={value} value={value}>
              <Icon className="text-muted-foreground" aria-hidden="true" />

              {label}
            </DropdownMenuRadioItem>
          ))}
        </DropdownMenuRadioGroup>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
