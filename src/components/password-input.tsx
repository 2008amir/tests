import { useState, type ComponentProps } from 'react';
import { Eye, EyeOff } from 'lucide-react';
import { Input } from '@/components/ui/input';
export function PasswordInput({ label, ...props }: ComponentProps<typeof Input> & { label: string }) {
  const [visible, setVisible] = useState(false);
  return <div className="relative"><Input {...props} type={visible ? 'text' : 'password'} className="pr-12" /><button type="button" aria-label={`${visible ? 'Hide' : 'Show'} ${label.toLowerCase()}`} aria-pressed={visible} onClick={() => setVisible(!visible)} className="absolute inset-y-0 right-0 flex w-11 items-center justify-center rounded-r-md text-muted-foreground focus-visible:ring-2 focus-visible:ring-ring">{visible ? <EyeOff size={18} /> : <Eye size={18} />}</button></div>;
}
