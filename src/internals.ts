/**
 * @fileoverview Internal utilities and components for Remote Flows
 * @internal
 *
 * ⚠️ WARNING: These APIs are internal and may change without notice.
 * They are not covered by semantic versioning guarantees.
 * Use at your own risk.
 */

// Internal utilities
export { cn, sanitizeHtml } from './lib/utils';

// UI Components for internal use
export { Button, buttonVariants } from './components/ui/button';

export {
  Card,
  CardHeader,
  CardTitle,
  CardDescription,
  CardContent,
  CardFooter,
} from './components/ui/card';

export {
  Collapsible,
  CollapsibleContent,
  CollapsibleTrigger,
} from './components/ui/collapsible';

export {
  Drawer,
  DrawerContent,
  DrawerHeader,
  DrawerTitle,
  DrawerTrigger,
} from './components/ui/drawer';

export {
  Dialog,
  DialogTrigger,
  DialogContent,
  DialogHeader,
  DialogTitle,
  DialogDescription,
  DialogFooter,
} from './components/ui/dialog';

export {
  FullScreenDialog,
  FullScreenDialogTrigger,
  FullScreenDialogContent,
  FullScreenDialogHeader,
  FullScreenDialogTitle,
  FullScreenDialogDescription,
  FullScreenDialogFooter,
} from './components/ui/full-screen-dialog';

export { Tabs, TabsList, TabsTrigger, TabsContent } from './components/ui/tabs';

export { Alert, AlertDescription, AlertTitle } from './components/ui/alert';

export { Badge, badgeVariants } from './components/ui/badge';

export { FileUploader } from './components/ui/file-uploader';

// Add any other UI components you want to share
export { Input } from './components/ui/input';
export { Label } from './components/ui/label';
export { Checkbox } from './components/ui/checkbox';
export { RadioGroup, RadioGroupItem } from './components/ui/radio-group';
export {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from './components/ui/select';
export { ScrollArea } from './components/ui/scroll-area';
export { BasicTooltip } from './components/ui/basic-tooltip';

// JSON Schema Comparison Tool
export { JsonSchemaComparison } from './components/JsonSchemaComparison';
export type {
  JsonSchemaComparisonProps,
  SchemaComparisonVersion,
  SchemaComparisonVersionOption,
} from './components/JsonSchemaComparison';

// JSON Schema Playground
export {
  JsonSchemaPlaygroundFlow,
  useJsonSchemaPlayground,
} from '@/src/flows/JsonSchemaPlayground';
export type {
  JsonSchemaPlaygroundFlowProps,
  JsonSchemaPlaygroundFormProps,
  JsonSchemaPlaygroundRenderProps,
  SampleSchema,
} from '@/src/flows/JsonSchemaPlayground';

// DailySchedule components for custom implementations
export { DailyScheduleSummaryBody } from '@/src/flows/Onboarding/components/DailySchedule/DailyScheduleSummaryBody';
export { DailyScheduleHoursErrorBanner } from '@/src/flows/Onboarding/components/DailySchedule/DailyScheduleHoursErrorBanner';
