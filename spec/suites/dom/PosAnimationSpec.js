import {PosAnimation} from '../../../src/dom/PosAnimation.js';
import * as DomUtil from '../../../src/dom/DomUtil.js';
import {Point} from '../../../src/geometry/Point.js';
import sinon from 'sinon';

describe('PosAnimation', () => {
	let clock, anim, el;

	beforeEach(() => {
		clock = sinon.useFakeTimers({toFake: ['Date', 'requestAnimationFrame', 'cancelAnimationFrame']});
		anim = new PosAnimation();
		el = document.createElement('div');
		DomUtil.setPosition(el, new Point(0, 0));
	});

	afterEach(() => {
		clock.restore();
	});

	it('moves the element to the target and fires end once', () => {
		const end = sinon.spy();
		anim.on('end', end);
		anim.run(el, new Point(100, 0), 0.1);
		clock.tick(200);
		expect(DomUtil.getPosition(el)).to.eql(new Point(100, 0));
		expect(end.calledOnce).to.be.true;
	});

	it('keeps a run started from the final step of the previous one', () => {
		let replaced = false;
		anim.on('step', () => {
			if (!replaced && DomUtil.getPosition(el).x === 100) {
				replaced = true;
				anim.run(el, new Point(200, 0), 0.1);
			}
		});
		anim.run(el, new Point(100, 0), 0.1);
		clock.tick(300);
		expect(DomUtil.getPosition(el)).to.eql(new Point(200, 0));
	});

	it('does not recurse when stopped from a step listener', () => {
		const step = sinon.spy(() => anim.stop()), end = sinon.spy();
		anim.on({step, end});
		anim.run(el, new Point(100, 0), 1);
		clock.tick(20);
		expect(step.callCount).to.equal(2);
		expect(end.calledOnce).to.be.true;
	});

	it('fires end once when stopped after the duration elapsed', () => {
		const end = sinon.spy();
		anim.on('end', end);
		anim.run(el, new Point(100, 0), 0.1);
		clock.setSystemTime(Date.now() + 200);
		anim.stop();
		expect(DomUtil.getPosition(el)).to.eql(new Point(100, 0));
		expect(end.calledOnce).to.be.true;
	});
});
