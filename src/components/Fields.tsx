import { formatCount } from '../lib/format'

export const SUBSCRIBERS = [100, 1000, 10_000, 50_000, 100_000, 500_000, 1_000_000]

export function Choice<T extends string>(props: {
  label: string
  value: T
  options: readonly (readonly [T, string])[]
  onChange: (value: T) => void
}) {
  return (
    <label className="field">
      {props.label}
      <select value={props.value} onChange={(event) => props.onChange(event.target.value as T)}>
        {props.options.map(([value, text]) => (
          <option key={value} value={value}>
            {text}
          </option>
        ))}
      </select>
    </label>
  )
}

export function Range(props: {
  label: string
  steps: number[]
  min: number
  max: number
  onChange: (min: number, max: number) => void
}) {
  // Garde une borne inhabituelle venue de l'adresse.
  const steps = [...new Set([...props.steps, props.min, props.max])].filter(Boolean).sort((a, b) => a - b)
  const select = (name: string, value: number, choose: (value: number) => void) => (
    <select aria-label={`${props.label}, ${name}`} value={value} onChange={(event) => choose(Number(event.target.value))}>
      <option value={0}>{name}</option>
      {steps.map((step) => (
        <option key={step} value={step}>
          {formatCount(step)}
        </option>
      ))}
    </select>
  )
  return (
    <fieldset className="field range">
      <legend>{props.label}</legend>
      {/* Une borne qui dépasse l'autre la remet à « pas de limite ». */}
      {select('Minimum', props.min, (min) => props.onChange(min, props.max && min > props.max ? 0 : props.max))}
      {select('Maximum', props.max, (max) => props.onChange(max && props.min > max ? 0 : props.min, max))}
    </fieldset>
  )
}
