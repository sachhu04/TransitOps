import { useState } from 'react';
import { Button } from '@/components/ui/button';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { cn } from '@/lib/utils';
import { authInputClass } from './AuthLayout';

export function PasswordField({
  label,
  autoComplete,
  describedBy,
  invalid,
}: {
  label: string;
  autoComplete: 'current-password' | 'new-password';
  describedBy?: string;
  invalid?: boolean;
}) {
  const [visible, setVisible] = useState(false);

  return (
    <div className="space-y-2">
      <Label htmlFor="password">{label}</Label>
      <div className="relative">
        <Input
          id="password"
          name="password"
          type={visible ? 'text' : 'password'}
          autoComplete={autoComplete}
          autoCapitalize="none"
          spellCheck={false}
          required
          aria-invalid={invalid}
          aria-describedby={describedBy}
          className={cn(authInputClass, 'pr-16')}
        />
        <Button
          type="button"
          variant="ghost"
          className="absolute inset-y-0 right-0 h-11 min-w-14 rounded-l-none text-muted-foreground focus-visible:ring-primary/30"
          aria-controls="password"
          aria-label={visible ? 'Hide password' : 'Show password'}
          onClick={() => setVisible((previous) => !previous)}
        >
          {visible ? 'Hide' : 'Show'}
        </Button>
      </div>
    </div>
  );
}
