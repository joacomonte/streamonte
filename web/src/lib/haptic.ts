// Vibración mínima al apretar cualquier botón de la web (celu). Android/Chrome: `navigator.vibrate` de 8 ms. Safari de
// iPhone no tiene `vibrate`: desde iOS 18, tocar un `<input type="checkbox" switch>` da un tic háptico del sistema, así
// que se usa uno oculto. Con "reducir movimiento" o sin pantalla táctil no hace nada. Se instala una vez desde el layout.

const BUTTONS = 'button:not(:disabled), [role="button"], a.nu-round, a.nu-lift, a.nu-solid';

/** Engancha el tic en toda la página; devuelve cómo soltarlo. */
export function installHaptic(): () => void {
	if (!matchMedia('(pointer: coarse)').matches || matchMedia('(prefers-reduced-motion: reduce)').matches) return () => {};
	const canVibrate = typeof navigator.vibrate === 'function';
	let iosSwitch: HTMLLabelElement | null = null;
	if (!canVibrate) {
		iosSwitch = document.createElement('label');
		iosSwitch.setAttribute('aria-hidden', 'true');
		iosSwitch.style.cssText = 'position:fixed;width:1px;height:1px;opacity:0;pointer-events:none;overflow:hidden';
		const input = document.createElement('input');
		input.type = 'checkbox';
		input.setAttribute('switch', '');
		input.tabIndex = -1;
		iosSwitch.append(input);
		document.body.append(iosSwitch);
	}
	const onpress = (e: PointerEvent) => {
		if (!(e.target instanceof Element) || !e.target.closest(BUTTONS)) return;
		if (canVibrate) navigator.vibrate(8);
		else iosSwitch?.click();
	};
	document.addEventListener('pointerdown', onpress, { passive: true });
	return () => {
		document.removeEventListener('pointerdown', onpress);
		iosSwitch?.remove();
	};
}
