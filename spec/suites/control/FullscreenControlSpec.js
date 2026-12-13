import {FullscreenControl, LeafletMap} from 'leaflet';
import sinon from 'sinon';
import UIEventSimulator from 'ui-event-simulator';
import {userEvent} from 'vitest/browser';
import {createContainer, removeMapContainer} from '../SpecHelper.js';

describe('FullscreenControl', () => {
	let container, map;

	beforeEach(() => {
		container = createContainer();
		map = new LeafletMap(container).setView([0, 0], 1);
	});

	afterEach(() => {
		removeMapContainer(map, container);
	});

	it('toggles pseudo-fullscreen and fires map events', () => {
		const control = new FullscreenControl({pseudo: true}).addTo(map),
		enter = sinon.spy(), exit = sinon.spy();
		map.on({enterfullscreen: enter, exitfullscreen: exit});

		control.toggle();
		expect(control.isFullscreen()).to.equal(true);
		expect(container.classList.contains('leaflet-pseudo-fullscreen')).to.equal(true);
		expect(container.classList.contains('leaflet-fullscreen-on')).to.equal(true);
		expect(control.getContainer().querySelector('a').title).to.equal('Exit fullscreen');
		expect(enter.calledOnce).to.equal(true);

		control.toggle();
		expect(control.isFullscreen()).to.equal(false);
		expect(container.classList.contains('leaflet-pseudo-fullscreen')).to.equal(false);
		expect(exit.calledOnce).to.equal(true);
	});

	it('sets fullscreen explicitly, ignoring no-op calls', () => {
		const control = new FullscreenControl({pseudo: true}).addTo(map),
		enter = sinon.spy(), exit = sinon.spy();
		map.on({enterfullscreen: enter, exitfullscreen: exit});

		control.setFullscreen(false);
		expect(exit.called).to.equal(false);

		control.setFullscreen(true).setFullscreen(true);
		expect(control.isFullscreen()).to.equal(true);
		expect(enter.calledOnce).to.equal(true);

		control.setFullscreen(false).setFullscreen(false);
		expect(control.isFullscreen()).to.equal(false);
		expect(exit.calledOnce).to.equal(true);
	});

	it('exits pseudo-fullscreen on Escape unless something else handled it', () => {
		const control = new FullscreenControl({pseudo: true}).addTo(map).toggle(),
		prevented = new KeyboardEvent('keydown', {key: 'Escape', cancelable: true});
		prevented.preventDefault();

		document.dispatchEvent(prevented);
		expect(control.isFullscreen()).to.equal(true);

		document.dispatchEvent(new KeyboardEvent('keydown', {key: 'Escape'}));
		expect(control.isFullscreen()).to.equal(false);
	});

	it('toggles on Space, ignoring key repeat', () => {
		const control = new FullscreenControl({pseudo: true}).addTo(map),
		link = control.getContainer().querySelector('a'),
		keydown = new KeyboardEvent('keydown', {key: ' ', bubbles: true, cancelable: true});

		link.dispatchEvent(keydown);
		expect(control.isFullscreen()).to.equal(true);
		expect(keydown.defaultPrevented).to.equal(true);

		UIEventSimulator.fire('keydown', link, {key: ' ', repeat: true});
		expect(control.isFullscreen()).to.equal(true);

		UIEventSimulator.fire('keydown', link, {key: 'a'});
		expect(control.isFullscreen()).to.equal(true);

		control.toggle();
	});

	it('exits fullscreen when removed', () => {
		const control = new FullscreenControl({pseudo: true}).addTo(map).toggle();
		control.remove();
		expect(container.classList.contains('leaflet-pseudo-fullscreen')).to.equal(false);
		expect(container.classList.contains('leaflet-fullscreen-on')).to.equal(false);
	});

	it('does nothing when not on a map', () => {
		const control = new FullscreenControl({pseudo: true});
		expect(() => control.toggle().setFullscreen(false)).not.to.throw();

		control.addTo(map).remove();
		expect(() => control.toggle()).not.to.throw();
		expect(control.isFullscreen()).to.equal(false);
		expect(container.classList.contains('leaflet-pseudo-fullscreen')).to.equal(false);
	});

	it('fullscreens a given container', () => {
		const parent = document.createElement('div'),
		control = new FullscreenControl({container: parent, pseudo: true}).addTo(map).toggle();
		expect(parent.classList.contains('leaflet-pseudo-fullscreen')).to.equal(true);
		control.toggle();
	});
	describe('native', () => {
		// a detached fullscreen element exits fullscreen right away, but fullscreenchange only reaches the document,
		// and in WebKit not even that when the target is in an iframe (as in tests)
		async function enterAndDetach() {
			const control = new FullscreenControl().addTo(map),
			entered = new Promise((resolve) => { map.once('enterfullscreen', resolve); });
			await userEvent.click(control.getContainer().querySelector('a'));
			await entered;
			container.remove();
			return control;
		}

		it('ignores a rejected request after the control is removed and added again', async () => {
			// A detached target makes the browser reject the fullscreen request.
			const target = document.createElement('div'),
			request = sinon.spy(target, 'requestFullscreen'),
			control = new FullscreenControl({container: target}).addTo(map);

			control.toggle();
			control.remove().addTo(map);
			await request.firstCall.returnValue.catch(() => {});

			expect(control.isFullscreen()).to.equal(false);
			expect(target.classList.contains('leaflet-pseudo-fullscreen')).to.equal(false);
		});

		it('resets a stale state on exit after the target left the document', async () => {
			const control = await enterAndDetach();
			control.setFullscreen(false);
			expect(control.isFullscreen()).to.equal(false);
			document.body.append(container);
		});

		it('removes cleanly after the target left the document', async () => {
			const control = await enterAndDetach();
			control.remove();
			expect(control.isFullscreen()).to.equal(false);
			document.body.append(container);
		});
	});
});
