import {EPSG3857, EPSG4326, LeafletMap, Point, WMSTileLayer} from 'leaflet';
import sinon from 'sinon';
import {createContainer, removeMapContainer} from '../../SpecHelper.js';

describe('WMSTileLayer', () => {
	afterEach(() => {
		sinon.restore();
	});

	describe('constructor', () => {
		it('sets wmsParams', () => {
			const layer = new WMSTileLayer('https://example.com/map', {opacity: 0.5, attribution: 'foo'});
			expect(layer.wmsParams).to.eql({
				...WMSTileLayer.defaultWmsParams,
				width: 256,
				height: 256
			});
		});

		it('keeps the image size in sync with the detectRetina tile size', () => {
			const dpr = sinon.stub(window, 'devicePixelRatio').value(1.25);
			expect(new WMSTileLayer('/wms', {detectRetina: true}).wmsParams.width).to.equal(256);
			dpr.value(2);
			expect(new WMSTileLayer('/wms', {detectRetina: true}).wmsParams.width).to.equal(256);
			dpr.restore();
		});

		it('does not send options of a subclass as WMS params', () => {
			class TimeWMSTileLayer extends WMSTileLayer {
				static defaultOptions = {timeDimension: null};
			}
			const layer = new TimeWMSTileLayer('/wms', {layers: 'a', timeDimension: 'x'});
			expect(layer.wmsParams.layers).to.equal('a');
			expect(layer.wmsParams).not.to.have.property('timeDimension');
			expect(layer.options.timeDimension).to.equal('x');
		});

		it('uses the default WMS params of a subclass', () => {
			class PngWMSTileLayer extends WMSTileLayer {
				static defaultWmsParams = {...WMSTileLayer.defaultWmsParams, format: 'image/png'};
			}
			expect(new PngWMSTileLayer('/wms', {layers: 'a'}).wmsParams.format).to.equal('image/png');
		});

		it('does not throw without options', () => {
			expect(new WMSTileLayer('/wms').wmsParams).to.eql({
				...WMSTileLayer.defaultWmsParams,
				width: 256,
				height: 256
			});
		});
	});

	describe('#getTileUrl', () => {
		let container, map;

		beforeEach(() => {
			container = createContainer();
			map = new LeafletMap(container).setView([0, 0], 0);
		});

		afterEach(() => {
			removeMapContainer(map, container);
		});

		it('accepts a relative service URL', () => {
			const layer = new WMSTileLayer('/wms?map=foo', {layers: 'roads'}).addTo(map);
			const url = new URL(layer.getContainer().querySelector('img').src);

			expect(url.origin).to.equal(location.origin);
			expect(url.pathname).to.equal('/wms');
			expect(url.searchParams.get('map')).to.equal('foo');
			expect(url.searchParams.get('layers')).to.equal('roads');
		});

		it('leaves out params set to undefined or null, so they can be cleared (#3441)', () => {
			const layer = new WMSTileLayer('/wms', {layers: 'roads', time: undefined}).addTo(map);
			const getParams = () => new URL(layer.getTileUrl(new Point(0, 0))).searchParams;
			expect(getParams().has('time')).to.be.false;

			layer.setParams({filter: 'a = 1'});
			expect(getParams().get('filter')).to.equal('a = 1');
			layer.setParams({filter: undefined});
			expect(getParams().has('filter')).to.be.false;
			layer.setParams({filter: null});
			expect(getParams().has('filter')).to.be.false;

			// empty strings and zeros are still sent, e.g. the default `styles`
			layer.setParams({elevation: 0});
			expect(getParams().get('styles')).to.equal('');
			expect(getParams().get('elevation')).to.equal('0');
		});

		it('uses the axis order of a custom CRS only for WMS 1.3', () => {
			class NorthEastCRS extends EPSG3857 {
				static code = 'TEST:NE';
				static wmsSwapXY = true;
			}
			const layer = new WMSTileLayer('/wms', {crs: NorthEastCRS}).addTo(map);
			const coords = Object.assign(new Point(1, 0), {z: 2});
			const getBbox = () => new URL(layer.getTileUrl(coords)).searchParams.get('bbox');
			const [minX, minY, maxX, maxY] = getBbox().split(',');
			expect(minX).not.to.equal(minY);

			layer.setParams({version: '1.3.0'});
			expect(getBbox()).to.equal([minY, minX, maxY, maxX].join(','));
		});

		it('updates the projection param and BBOX axis order on version change', () => {
			const layer = new WMSTileLayer('/wms', {layers: 'roads', crs: EPSG4326}).addTo(map);
			const getParams = () => new URL(layer.getTileUrl(new Point(0, 0))).searchParams;

			const [minX, minY, maxX, maxY] = getParams().get('bbox').split(',');
			expect(getParams().get('srs')).to.equal('EPSG:4326');

			layer.setParams({version: '1.3.0'});
			expect(getParams().get('crs')).to.equal('EPSG:4326');
			expect(getParams().has('srs')).to.be.false;
			expect(getParams().get('bbox')).to.equal([minY, minX, maxY, maxX].join(','));

			layer.setParams({version: '1.1.1'});
			expect(getParams().get('srs')).to.equal('EPSG:4326');
			expect(getParams().has('crs')).to.be.false;
			expect(getParams().get('bbox')).to.equal([minX, minY, maxX, maxY].join(','));
		});
	});
});
