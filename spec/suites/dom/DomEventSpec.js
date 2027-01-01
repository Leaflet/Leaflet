import {DomEvent, LeafletMap, Util} from 'leaflet';
import sinon from 'sinon';
import UIEventSimulator from 'ui-event-simulator';
import {userEvent} from 'vitest/browser';

describe('DomEvent', () => {
	let el, listener;

	beforeEach(() => {
		el = document.createElement('div');
		document.body.appendChild(el);
		listener = sinon.spy();
	});

	afterEach(() => {
		document.body.removeChild(el);
	});

	it('exposes only the public functions', () => {
		expect(Object.keys(DomEvent).sort()).to.eql([
			'disableClickPropagation', 'disableScrollPropagation', 'getPointerPosition', 'getWheelDelta', 'off', 'on',
			'preventDefault', 'stop', 'stopPropagation'
		]);
	});

	describe('#arguments check', () => {
		it('throws when el is not HTMLElement', () => {
			expect(() => DomEvent.on({}, 'click', Util.falseFn)).to.throw();
			expect(() => DomEvent.disableScrollPropagation({})).to.throw();
			expect(() => DomEvent.disableClickPropagation({})).to.throw();
			expect(() => DomEvent.getPointerPosition({clientX: 0, clientY: 0}, {})).to.throw();
			// .off does not throw atm
		});
	});

	describe('#on', () => {
		it('throws when type is undefined and fn is falseFn', () => {
			expect(() => DomEvent.on(el, undefined, Util.falseFn)).to.throw();
		});

		it('throws when type is null and fn is falseFn', () => {
			expect(() => DomEvent.on(el, null, Util.falseFn)).to.throw();
		});

		it('throws when type is false and fn is falseFn', () => {
			expect(() => DomEvent.on(el, false, Util.falseFn)).to.throw();
		});

		it('throws when type is "click" and fn is undefined', () => {
			expect(() => DomEvent.on(el, 'click', undefined)).to.throw();
		});

		it('throws when type is "click" and fn is null', () => {
			expect(() => DomEvent.on(el, 'click', null)).to.throw();
		});

		it('throws when type is "click" and fn is false', () => {
			expect(() => DomEvent.on(el, 'click', false)).to.throw();
		});

		it('throws when type is "dblclick" and fn is null', () => {
			expect(() => DomEvent.on(el, 'dblclick', null)).to.throw();
		});

		it('throws when type is "dblclick" and fn is false', () => {
			expect(() => DomEvent.on(el, 'dblclick', false)).to.throw();
		});

		it('throws when type is "dblclick" and fn is undefined', () => {
			expect(() => DomEvent.on(el, 'dblclick', undefined)).to.throw();
		});

		it('throws when type is "pointerdown" and fn is null', () => {
			expect(() => DomEvent.on(el, 'pointerdown', null)).to.throw();
		});

		it('throws when type is "pointerdown" and fn is false', () => {
			expect(() => DomEvent.on(el, 'pointerdown', false)).to.throw();
		});

		it('throws when type is "pointerdown" and fn is undefined', () => {
			expect(() => DomEvent.on(el, 'pointerdown', undefined)).to.throw();
		});

		it('throws when type is "pointerup" and fn is null', () => {
			expect(() => DomEvent.on(el, 'pointerup', null)).to.throw();
		});

		it('throws when type is "pointerup" and fn is false', () => {
			expect(() => DomEvent.on(el, 'pointerup', false)).to.throw();
		});

		it('throws when type is "pointerup" and fn is undefined', () => {
			expect(() => DomEvent.on(el, 'pointerup', undefined)).to.throw();
		});

		it('throws when type is "pointerover" and fn is null', () => {
			expect(() => DomEvent.on(el, 'pointerover', null)).to.throw();
		});

		it('throws when type is "pointerover" and fn is false', () => {
			expect(() => DomEvent.on(el, 'pointerover', false)).to.throw();
		});

		it('throws when type is "pointerover" and fn is undefined', () => {
			expect(() => DomEvent.on(el, 'pointerover', undefined)).to.throw();
		});

		it('throws when type is "pointerout" and fn is null', () => {
			expect(() => DomEvent.on(el, 'pointerout', null)).to.throw();
		});

		it('throws when type is "pointerout" and fn is false', () => {
			expect(() => DomEvent.on(el, 'pointerout', false)).to.throw();
		});

		it('throws when type is "pointerout" and fn is undefined', () => {
			expect(() => DomEvent.on(el, 'pointerout', undefined)).to.throw();
		});

		it('throws when type is "pointermove" and fn is null', () => {
			expect(() => DomEvent.on(el, 'pointermove', null)).to.throw();
		});

		it('throws when type is "pointermove" and fn is false', () => {
			expect(() => DomEvent.on(el, 'pointermove', false)).to.throw();
		});

		it('throws when type is "pointermove" and fn is undefined', () => {
			expect(() => DomEvent.on(el, 'pointermove', undefined)).to.throw();
		});

		it('throws when type is "contextmenu" and fn is null', () => {
			expect(() => DomEvent.on(el, 'contextmenu', null)).to.throw();
		});

		it('throws when type is "contextmenu" and fn is false', () => {
			expect(() => DomEvent.on(el, 'contextmenu', false)).to.throw();
		});

		it('throws when type is "contextmenu" and fn is undefined', () => {
			expect(() => DomEvent.on(el, 'contextmenu', undefined)).to.throw();
		});

		it('throws when type is "keyup" and fn is null', () => {
			expect(() => DomEvent.on(el, 'keyup', null)).to.throw();
		});

		it('throws when type is "keyup" and fn is false', () => {
			expect(() => DomEvent.on(el, 'keyup', false)).to.throw();
		});

		it('throws when type is "keyup" and fn is undefined', () => {
			expect(() => DomEvent.on(el, 'keyup', undefined)).to.throw();
		});

		it('throws when type is "keypress" and fn is null', () => {
			expect(() => DomEvent.on(el, 'keypress', null)).to.throw();
		});

		it('throws when type is "keypress" and fn is false', () => {
			expect(() => DomEvent.on(el, 'keypress', false)).to.throw();
		});

		it('throws when type is "keypress" and fn is undefined', () => {
			expect(() => DomEvent.on(el, 'keypress', undefined)).to.throw();
		});

		it('throws when type is "keydown" and fn is null', () => {
			expect(() => DomEvent.on(el, 'keydown', null)).to.throw();
		});

		it('throws when type is "keydown" and fn is false', () => {
			expect(() => DomEvent.on(el, 'keydown', false)).to.throw();
		});

		it('throws when type is "keydown" and fn is undefined', () => {
			expect(() => DomEvent.on(el, 'keydown', undefined)).to.throw();
		});

		it('throws when type is "keydown and click" and fn is null', () => {
			expect(() => DomEvent.on(el, 'keydown click', null)).to.throw();
		});

		it('throws when type is "keydown and click" and fn is false', () => {
			expect(() => DomEvent.on(el, 'keydown click', false)).to.throw();
		});

		it('throws when type is "keydown and click" and fn is undefined', () => {
			expect(() => DomEvent.on(el, 'keydown click', undefined)).to.throw();
		});

		it('adds a listener and calls it on event with click', () => {
			const listener2 = sinon.spy();
			DomEvent.on(el, 'click', listener);
			DomEvent.on(el, 'click', listener2);

			UIEventSimulator.fire('click', el);

			expect(listener.called).to.be.true;
			expect(listener2.called).to.be.true;
		});

		it('adds a listener and calls it on event with click and keypress', () => {
			const listener2 = sinon.spy();
			DomEvent.on(el, 'click keypress', listener);
			DomEvent.on(el, 'click', listener2);

			UIEventSimulator.fire('click', el);
			UIEventSimulator.fire('keypress', el);

			expect(listener.calledTwice).to.be.true;
			expect(listener2.calledOnce).to.be.true;
		});

		it('adds a listener when passed an event map', () => {
			const listener = sinon.spy();

			DomEvent.on(el, {click: listener});

			UIEventSimulator.fire('click', el);

			sinon.assert.called(listener);
		});

		it('adds 2 listener when passed an event map with multiple events', () => {
			const listener2 = sinon.spy();

			DomEvent.on(el, {click: listener, keypress: listener2});

			UIEventSimulator.fire('click', el);
			UIEventSimulator.fire('keypress', el);

			sinon.assert.called(listener);
			sinon.assert.called(listener2);
		});

		it('binds "this" to the given context', () => {
			const obj = {foo: 'bar'};
			DomEvent.on(el, 'click', listener, obj);

			UIEventSimulator.fire('click', el);

			expect(listener.calledOn(obj)).to.be.true;
		});

		it('binds "this" to the given context with multiple types', () => {
			const obj = {foo: 'bar'};
			DomEvent.on(el, 'click keypress', listener, obj);

			UIEventSimulator.fire('click', el);
			UIEventSimulator.fire('keypress', el);

			expect(listener.calledTwice).to.be.true;
			expect(listener.alwaysCalledOn(obj)).to.be.true;
		});

		it('binds "this" to the given context when passed an event map', () => {
			const listener = sinon.spy(),
			ctx = {foo: 'bar'};

			DomEvent.on(el, {click: listener}, ctx);

			UIEventSimulator.fire('click', el);

			sinon.assert.calledOn(listener, ctx);
		});

		it('binds "this" to the given context when passed an event map with multiple events', () => {
			const listener2 = sinon.spy(),
			ctx = {foo: 'bar'};

			DomEvent.on(el, {click: listener, keypress: listener2}, ctx);

			UIEventSimulator.fire('click', el);
			UIEventSimulator.fire('keypress', el);

			sinon.assert.calledOn(listener, ctx);
			sinon.assert.calledOn(listener2, ctx);
		});

		it('passes an event object to the listener', () => {
			DomEvent.on(el, 'click', listener);

			UIEventSimulator.fire('click', el);

			expect(listener.lastCall.args[0].type).to.eql('click');
		});

		it('passes two event objects to the listener', () => {
			DomEvent.on(el, 'click keypress', listener);

			UIEventSimulator.fire('click', el);
			UIEventSimulator.fire('keypress', el);

			expect(listener.firstCall.args[0].type).to.eql('click');
			expect(listener.secondCall.args[0].type).to.eql('keypress');
		});
	});

	describe('#off', () => {
		it('removes a previously added listener', () => {
			DomEvent.on(el, 'click', listener);
			DomEvent.off(el, 'click', listener);

			UIEventSimulator.fire('click', el);

			expect(listener.notCalled).to.be.true;
		});

		it('removes a previously added event', () => {
			DomEvent.on(el, 'click keypress', listener);
			DomEvent.off(el, 'click', listener);

			UIEventSimulator.fire('click', el);
			UIEventSimulator.fire('keypress', el);

			expect(listener.calledOnce).to.be.true;
			expect(listener.lastCall.args[0].type).to.eql('keypress');
		});

		it('only removes the specified listener', () => {
			const listenerA = sinon.spy(),
			listenerB = sinon.spy();

			DomEvent.on(el, 'click', listenerA);
			DomEvent.on(el, 'click', listenerB);
			DomEvent.off(el, 'click', listenerA);

			UIEventSimulator.fire('click', el);

			expect(listenerA.called).to.be.false;
			expect(listenerB.called).to.be.true;
		});

		it('removes a previously added listener when passed an event map', () => {
			const listener = sinon.spy(),
			events = {click: listener};

			DomEvent.on(el, events);
			DomEvent.off(el, events);

			UIEventSimulator.fire('click', el);

			sinon.assert.notCalled(listener);
		});

		it('removes a previously added listener when passed an event map with multiple events', () => {
			const listener2 = sinon.spy(),
			events = {click: listener, keypress: listener2};

			DomEvent.on(el, events);
			DomEvent.off(el, events);

			UIEventSimulator.fire('click', el);
			UIEventSimulator.fire('keypress', el);

			sinon.assert.notCalled(listener);
			sinon.assert.notCalled(listener2);
		});

		it('removes a previously added event when passed an event map with multiple events', () => {
			const listener2 = sinon.spy(),
			events = {click: listener, keypress: listener2},
			events2 = {click: listener};

			DomEvent.on(el, events);
			DomEvent.off(el, events2);

			UIEventSimulator.fire('click', el);
			UIEventSimulator.fire('keypress', el);

			sinon.assert.notCalled(listener);
			expect(listener2.lastCall.args[0].type).to.eql('keypress');
		});

		it('removes listener added with context', () => {
			const listener = sinon.spy(),
			ctx = {foo: 'bar'};

			DomEvent.on(el, 'click', listener, ctx);
			DomEvent.off(el, 'click', listener, ctx);

			UIEventSimulator.fire('click', el);

			sinon.assert.notCalled(listener);
		});

		it('removes listener added with context when passed an event map', () => {
			const listener = sinon.spy(),
			events = {click: listener},
			ctx = {foo: 'bar'};

			DomEvent.on(el, events, ctx);
			DomEvent.off(el, events, ctx);

			UIEventSimulator.fire('click', el);

			sinon.assert.notCalled(listener);
		});

		it('removes listener added with context when passed an event map with multiple events', () => {
			const listener2 = sinon.spy(),
			events = {click: listener, keypress: listener2},
			events2 = {click: listener},
			ctx = {foo: 'bar'};

			DomEvent.on(el, events, ctx);
			DomEvent.off(el, events2, ctx);

			UIEventSimulator.fire('click', el);
			UIEventSimulator.fire('keypress', el);

			sinon.assert.notCalled(listener);
			expect(listener2.lastCall.args[0].type).to.eql('keypress');
		});

		it('only removes listener when proper context specified', () => {
			let listener = sinon.spy();
			const ctx = {foo: 'bar'};

			DomEvent.on(el, 'click', listener);
			DomEvent.off(el, 'click', listener, ctx);

			UIEventSimulator.fire('click', el);

			sinon.assert.called(listener);

			listener = sinon.spy();
			DomEvent.on(el, 'click', listener, ctx);
			DomEvent.off(el, 'click', listener, {}); // wrong context
			DomEvent.off(el, 'click', listener);

			UIEventSimulator.fire('click', el);

			sinon.assert.called(listener);
		});

		it('only removes listener when proper context specified when passed an event map', () => {
			let listener = sinon.spy(),
			events = {click: listener};
			const ctx = {foo: 'bar'};

			DomEvent.on(el, events);
			DomEvent.off(el, events, ctx);

			UIEventSimulator.fire('click', el);

			sinon.assert.called(listener);

			listener = sinon.spy();
			events = {click: listener};

			DomEvent.on(el, events, ctx);
			DomEvent.off(el, events);
			DomEvent.off(el, events, {}); // wrong context

			UIEventSimulator.fire('click', el);

			sinon.assert.called(listener);
		});

		it('removes all listeners when only passed the HTMLElement', () => {
			const listenerA = sinon.spy(),
			listenerB = sinon.spy();

			DomEvent.on(el, 'click', listenerA);
			DomEvent.on(el, 'click', listenerB, {});
			DomEvent.off(el);

			UIEventSimulator.fire('click', el);

			expect(listenerA.called).to.be.false;
			expect(listenerB.called).to.be.false;
		});

		it('only removes specified listeners type', () => {
			const listenerClick = sinon.spy(),
			listenerDblClick = sinon.spy();

			DomEvent.on(el, 'click', listenerClick);
			DomEvent.on(el, 'dblclick', listenerDblClick);
			DomEvent.off(el, 'click');
			UIEventSimulator.fire('click', el);
			UIEventSimulator.fire('dblclick', el);

			sinon.assert.notCalled(listenerClick);
			sinon.assert.called(listenerDblClick);
		});

		it('throws when types/fn are undefined/null/false', () => {
			expect(() => DomEvent.off(el, undefined)).to.throw();
			expect(() => DomEvent.off(el, null)).to.throw();
			expect(() => DomEvent.off(el, false)).to.throw();

			expect(() => DomEvent.off(el, 'click', undefined)).to.throw();
			expect(() => DomEvent.off(el, 'click', null)).to.throw();
			expect(() => DomEvent.off(el, 'click', false)).to.throw();
		});

		it('removes listener when passed an event map', () => {
			const listener = sinon.spy();

			DomEvent.on(el, 'click', listener);
			DomEvent.off(el, {'click': listener});

			UIEventSimulator.fire('click', el);

			expect(listener.called).to.be.false;
		});
	});

	describe('#stopPropagation', () => {
		it('stops propagation of the given event', () => {
			const child = document.createElement('div');
			el.appendChild(child);
			DomEvent.on(child, 'click', DomEvent.stopPropagation);
			DomEvent.on(el, 'click', listener);

			UIEventSimulator.fire('click', child);

			expect(listener.notCalled).to.be.true;
		});
	});

	describe('#stop', () => {
		it('stops propagation and prevents the default action of a DOM event', () => {
			const e = new MouseEvent('click', {cancelable: true});
			const stopPropagation = sinon.spy(e, 'stopPropagation');
			DomEvent.stop(e);

			expect(stopPropagation.calledOnce).to.be.true;
			expect(e.defaultPrevented).to.be.true;
		});

		it('does not prevent the default action of a Leaflet event\'s original event', () => {
			const originalEvent = new MouseEvent('click', {cancelable: true});
			DomEvent.stop({originalEvent});

			expect(originalEvent.defaultPrevented).to.be.false;
		});
	});

	describe('#disableScrollPropagation', () => {
		it('stops wheel events from propagation to parent elements', () => {
			const child = document.createElement('div');
			el.appendChild(child);
			DomEvent.on(el, 'wheel', listener);

			DomEvent.disableScrollPropagation(child);
			UIEventSimulator.fire('wheel', child);

			expect(listener.notCalled).to.be.true;
		});

		it('lets a trackpad pinch through', () => {
			const child = document.createElement('div');
			el.appendChild(child);
			DomEvent.on(el, 'wheel', listener);

			DomEvent.disableScrollPropagation(child);
			UIEventSimulator.fire('wheel', child, {ctrlKey: true});

			expect(listener.calledOnce).to.be.true;
		});

		it('stops a trackpad pinch that something inside the element has handled', () => {
			const child = document.createElement('div');
			el.appendChild(child);
			DomEvent.on(child, 'wheel', DomEvent.preventDefault);
			DomEvent.on(el, 'wheel', listener);

			DomEvent.disableScrollPropagation(child);
			UIEventSimulator.fire('wheel', child, {ctrlKey: true, cancelable: true});

			expect(listener.notCalled).to.be.true;
		});
	});

	describe('#disableClickPropagation', () => {
		it('stops click events from propagation to parent elements', () => { // except 'click'
			const child = document.createElement('div');
			el.appendChild(child);
			DomEvent.disableClickPropagation(child);
			DomEvent.on(el, 'dblclick contextmenu pointerdown', listener);

			UIEventSimulator.fire('dblclick', child);
			UIEventSimulator.fire('contextmenu', child);
			UIEventSimulator.fire('pointerdown', child);

			expect(listener.notCalled).to.be.true;
		});

		it('prevents click event on map object, but propagates to DOM elements', () => { // to solve #301
			const child = document.createElement('div');
			el.appendChild(child);
			DomEvent.disableClickPropagation(child);
			DomEvent.on(el, 'click', listener);
			const grandChild = document.createElement('div');
			child.appendChild(grandChild);

			const map = new LeafletMap(el).setView([0, 0], 0);
			const mapClickListener = sinon.spy();
			const mapOtherListener = sinon.spy();
			map.on('click', mapClickListener);          // control case
			map.on('keydown', mapOtherListener);       // control case

			UIEventSimulator.fire('click', grandChild);
			UIEventSimulator.fire('keydown', grandChild);

			expect(mapOtherListener.called).to.be.true; // control case
			expect(listener.called).to.be.true;
			expect(mapClickListener.notCalled).to.be.true;

			UIEventSimulator.fire('click', child);
			UIEventSimulator.fire('keydown', child);

			expect(listener.calledTwice).to.be.true;
			expect(mapClickListener.notCalled).to.be.true;

			map.remove();
		});
	});

	describe('pointer capture', () => {
		let map;

		beforeEach(() => {
			el.style.width = el.style.height = '200px';
			map = new LeafletMap(el).setView([0, 0], 0);
		});

		afterEach(() => {
			map.remove();
		});

		// the pointer is released again on pointerup, so the capture has to be read while handling pointerdown
		function trackPointerdown(target) {
			const state = {};
			DomEvent.on(target, 'pointerdown', (e) => {
				state.captured = e.target.hasPointerCapture(e.pointerId);
			});
			return state;
		}

		it('captures the pointer on the map container', async () => {
			const state = trackPointerdown(el);

			await userEvent.click(el, {position: {x: 5, y: 5}});

			expect(state.captured).to.be.true;
		});

		it('does not capture the pointer on a search input in a control', async () => {
			const control = document.createElement('div');
			const input = Object.assign(document.createElement('input'), {type: 'search', value: 'abc'});
			control.appendChild(input);
			el.appendChild(control);
			DomEvent.disableClickPropagation(control);
			const state = trackPointerdown(input);

			await userEvent.click(input);

			expect(state.captured).to.be.false;
		});

		it('does not capture the pointer on popup content', async () => {
			const content = document.createElement('div');
			content.style.width = content.style.height = '30px';
			map.openPopup(content, [0, 0]);
			const state = trackPointerdown(content);

			await userEvent.click(content);

			expect(state.captured).to.be.false;
		});
	});

	describe('#getWheelDelta', () => {
		it('scales pixel deltas by device pixel ratio', () => {
			const e = new WheelEvent('wheel', {deltaY: 100, deltaMode: 0});
			const dpr = sinon.stub(window, 'devicePixelRatio').value(1);
			expect(DomEvent.getWheelDelta(e)).to.equal(-50);
			dpr.value(2);
			expect(DomEvent.getWheelDelta(e)).to.equal(-25);
			dpr.restore();
		});

		it('scales line and page deltas', () => {
			expect(DomEvent.getWheelDelta(new WheelEvent('wheel', {deltaY: 3, deltaMode: 1}))).to.equal(-60);
			expect(DomEvent.getWheelDelta(new WheelEvent('wheel', {deltaY: -1, deltaMode: 2}))).to.equal(60);
		});

		it('returns 0 for horizontal and depth scrolling', () => {
			expect(DomEvent.getWheelDelta(new WheelEvent('wheel', {deltaX: 100, deltaMode: 0}))).to.equal(0);
			expect(DomEvent.getWheelDelta(new WheelEvent('wheel', {deltaZ: 3, deltaMode: 1}))).to.equal(0);
		});
	});

	describe('#preventDefault', () => {
		it('prevents the default action of event', (done) => {
			DomEvent.on(el, 'click', (e) => {
				expect(e.defaultPrevented).not.to.be.true; // control case

				DomEvent.preventDefault(e);

				expect(e.defaultPrevented).to.be.true;
				done();
			});

			UIEventSimulator.fire('click', el);
		});
	});
});
