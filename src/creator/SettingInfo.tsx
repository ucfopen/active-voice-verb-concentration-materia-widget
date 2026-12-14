import { useEffect, useId, useRef, useState } from 'react'

interface SettingInfoProps {
	label: string
	children: string
}

export default function SettingInfo({ label, children }: SettingInfoProps) {
	const [open, setOpen] = useState(false)
	const containerRef = useRef<HTMLSpanElement>(null)
	const infoId = useId()

	useEffect(() => {
		if (!open) return
		function closeOutside(event: Event) {
			if (event.target instanceof Node && !containerRef.current?.contains(event.target)) setOpen(false)
		}
		function closeOnEscape(event: KeyboardEvent) {
			if (event.key === 'Escape') {
				event.preventDefault()
				setOpen(false)
			}
		}
		document.addEventListener('pointerdown', closeOutside)
		document.addEventListener('focusin', closeOutside)
		document.addEventListener('keydown', closeOnEscape)
		return () => {
			document.removeEventListener('pointerdown', closeOutside)
			document.removeEventListener('focusin', closeOutside)
			document.removeEventListener('keydown', closeOnEscape)
		}
	}, [open])

	return (
		<span className="setting-info" ref={containerRef}>
			<button className="setting-info-button" type="button" aria-label={`More information about ${label}`}
				aria-expanded={open} aria-controls={open ? infoId : undefined}
				aria-describedby={open ? infoId : undefined} onClick={() => setOpen((current) => !current)}>
				<span aria-hidden="true">i</span>
			</button>
			{open && <span className="setting-info-popover" id={infoId} role="tooltip">{children}</span>}
		</span>
	)
}
