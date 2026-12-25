import {LeafletMap, ScaleControl} from 'leaflet';
import sinon from 'sinon';
import {createContainer, removeMapContainer} from '../SpecHelper.js';

describe('ScaleControl', () => {
	it('can be added to an unloaded map', () => {
		const map = new LeafletMap(document.createElement('div'));
		new ScaleControl().addTo(map);
	});

	it('rounds distances under 1 m down instead of up to 1 m', () => {
		const scale = new ScaleControl({maxWidth: 100, imperial: false});
		scale.onAdd(new LeafletMap(document.createElement('div')));

		for (const [maxMeters, label] of [[0.35, '0.3 m'], [0.07, '0.05 m'], [0.0025, '0.002 m'], [0.999, '0.5 m']]) {
			scale._updateScales(maxMeters);
			expect(scale._mScale.textContent).to.equal(label);
			expect(parseInt(scale._mScale.style.width, 10)).to.be.at.most(100);
		}
	});

	it('keeps exact sub-meter steps and rounds down just below them', () => {
		const scale = new ScaleControl();

		scale.onAdd(new LeafletMap(document.createElement('div')));
		scale._updateScales(0.3);
		expect(scale._mScale.textContent).to.equal('0.3 m');
		expect(scale._mScale.style.width).to.equal('100px');
		expect(scale._getRoundNum(0.0003)).to.equal(0.0003);
		expect(scale._getRoundNum(0.29999999999999993)).to.equal(0.2);
		expect(scale._getRoundNum(0.09999999999999999)).to.equal(0.05);
	});

	it('keeps rounding distances of 1 m and more as before', () => {
		const scale = new ScaleControl();

		expect([1, 1.5, 2.9, 4, 7, 12, 350, 999, 1000, 4800].map(n => scale._getRoundNum(n)))
			.to.eql([1, 1, 2, 3, 5, 10, 300, 500, 1000, 3000]);
	});

	it('doesn\'t throw when removed before the map loads', () => {
		const container = createContainer();
		const map = new LeafletMap(container);
		try {
			const scale = new ScaleControl().addTo(map);
			scale.remove();

			expect(() => map.setView([0, 0], 5)).not.to.throw();
		} finally {
			removeMapContainer(map, container);
		}
	});

	it('updates once when an unloaded map gets its initial view', () => {
		for (const options of [{}, {updateWhenIdle: true}]) {
			const container = createContainer();
			const map = new LeafletMap(container);
			try {
				const scale = new ScaleControl(options);
				const updateSpy = sinon.spy(scale, '_update');
				scale.addTo(map);

				map.setView([0, 0], 5);
				expect(scale._mScale.textContent).to.not.equal('');
				expect(updateSpy.calledOnce).to.be.true;
			} finally {
				removeMapContainer(map, container);
			}
		}
	});
});
