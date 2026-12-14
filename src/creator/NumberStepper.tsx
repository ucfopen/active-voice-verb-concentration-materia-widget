import type { Ref } from 'react'

interface NumberStepperProps {
	id: string
	label: string
	value: string
	min: number
	max: number
	invalid: boolean
	inputRef?: Ref<HTMLInputElement>
	onChange: (value: string) => void
	onStep?: (value: string) => void
	onBlur: () => void
}

export default function NumberStepper({ id, label, value, min, max, invalid, inputRef, onChange, onStep, onBlur }: NumberStepperProps) {
	const number = Number(value)
	const valid = value.trim() !== '' && Number.isInteger(number) && number >= min && number <= max
	return (
		<div className={`number-stepper${invalid ? ' number-stepper--invalid' : ''}`}>
			<button type="button" aria-label={`Decrease ${label}`} disabled={!valid || number <= min}
				onClick={() => (onStep ?? onChange)(String(number - 1))}>−</button>
			<input id={id} ref={inputRef} type="number" min={min} max={max} step={1} required value={value}
				aria-invalid={invalid || undefined} aria-describedby={invalid ? `${id}-error` : undefined}
				onChange={(event) => onChange(event.target.value)} onBlur={onBlur} />
			<button type="button" aria-label={`Increase ${label}`} disabled={!valid || number >= max}
				onClick={() => (onStep ?? onChange)(String(number + 1))}>+</button>
		</div>
	)
}
