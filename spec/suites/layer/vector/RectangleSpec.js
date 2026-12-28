import {Canvas, LineUtil, LeafletMap, Polygon, LatLng, Rectangle} from 'leaflet';
import {createContainer, removeMapContainer} from '../../SpecHelper.js';

describe('Rectangle', () => {
	let map, container;

	beforeEach(() => {
		container = createContainer();
		map = new LeafletMap(container, {center: [55.8, 37.6], zoom: 6});
	});

	afterEach(() => {
		removeMapContainer(map, container);
	});

	describe('#initialize', () => {
		it('keeps all four corners when the bounds have zero width', () => {
			const rect = new Rectangle([[1, 2], [1, 2]]);
			expect(rect.getLatLngs()[0]).to.have.length(4);

			rect.setBounds([[1, 2], [3, 2]]);
			expect(rect.getLatLngs()[0]).to.eql([
				new LatLng(1, 2), new LatLng(3, 2),
				new LatLng(3, 2), new LatLng(1, 2)
			]);
		});

		it('should never be flat', () => {
			const latLngs = [[1, 2], [3, 4]];

			const rect = new Rectangle(latLngs);

			expect(LineUtil.isFlat(rect._latlngs)).to.be.false;
			expect(rect.getLatLngs()).to.eql(rect._latlngs);
		});

		it('doesn\'t overwrite the given latlng array', () => {
			const originalLatLngs = [
				[1, 2],
				[3, 4]
			];
			const sourceLatLngs = originalLatLngs.slice();

			new Rectangle(sourceLatLngs);

			expect(sourceLatLngs).to.eql(originalLatLngs);
		});

		it('cannot be called with an empty array', () => {
			// Throws error due to undefined lat
			expect(() => {
				new Rectangle([]);
			}).to.throw();
		});

		it('can be initialized with extending bounds', () => {
			const originalLatLngs = [
				[0, 10], [20, 30],
				[40, 50], [60, 70] // extended bounds
			];

			const rect = new Rectangle(originalLatLngs);

			expect(rect._latlngs).to.eql([
				[new LatLng([0, 10]), new LatLng([60, 10]), new LatLng([60, 70]), new LatLng([0, 70])]
			]);
			expect(rect.getLatLngs()).to.eql(rect._latlngs);
		});
	});

	describe('#setBounds', () => {
		it('doesn\'t overwrite the given latlng array', () => {
			const originalLatLngs = [
				[1, 2],
				[3, 4]
			];
			const sourceLatLngs = originalLatLngs.slice();

			const rect = new Rectangle(sourceLatLngs);

			rect.setBounds(sourceLatLngs);

			expect(sourceLatLngs).to.eql(originalLatLngs);
		});

		it('changes original bounds to new bounds', () => {
			const originalLatLngs = [
				[1, 2],
				[3, 4]
			];

			const newLatLngs = [
				[5, 6],
				[7, 8]
			];

			const rect = new Rectangle(originalLatLngs);
			rect.setBounds(newLatLngs);

			expect(rect._latlngs).to.eql([
				[new LatLng([5, 6]), new LatLng([7, 6]), new LatLng([7, 8]), new LatLng([5, 8])]
			]);

			expect(rect.getLatLngs()).to.eql(rect._latlngs);
		});

		it('can be set with extending bounds', () => {
			const originalLatLngs = [
				[[2, 3], [4, 5]]
			];

			const newLatLngs = [
				[0, 10], [20, 30],
				[40, 50], [60, 70] // extending bounds
			];

			const rect = new Rectangle(originalLatLngs);
			rect.setBounds(newLatLngs);

			expect(rect._latlngs).to.eql([
				[new LatLng([0, 10]), new LatLng([60, 10]), new LatLng([60, 70]), new LatLng([0, 70])]
			]);
			expect(rect.getLatLngs()).to.eql(rect._latlngs);
		});
	});

	describe('#Canvas', () => {
		it('doesn\'t apply `focus` listener if element is undefined', () => {
			map.remove();

			map = new LeafletMap(container, {renderer: new Canvas()});
			map.setView([0, 0], 6);
			expect(() => {
				new Polygon([[[2, 3], [4, 5]]]).addTo(map).bindTooltip('test');
			}).to.not.throw();
		});
	});
});
