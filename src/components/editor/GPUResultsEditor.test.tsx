// @vitest-environment jsdom
import {afterEach, describe, expect, it} from 'vitest';
import {cleanup, fireEvent, render, screen} from '@testing-library/react';
import {useState} from 'react';
import {GPUResultsEditor} from './GPUResultsEditor';
import {freshSample} from '../../data/sample';

afterEach(cleanup);
function Harness() {
  const [project, setProject] = useState(freshSample);
  return <GPUResultsEditor project={project} issues={[]} onChange={results => setProject({...project, benchmark: {...project.benchmark, results}})}/>;
}
describe('GPU editor', () => {
  it('adds a GPU without inventing measurements, reorders and removes it', () => {
    render(<Harness/>);
    fireEvent.click(screen.getByText('+ Add graphics card'));
    expect(screen.getAllByLabelText('Graphics card')).toHaveLength(5);
    expect((screen.getAllByLabelText('Average FPS')[4] as HTMLInputElement).value).toBe('');
    fireEvent.click(screen.getByLabelText('Move GPU 5 up'));
    expect((screen.getAllByLabelText('Graphics card')[3] as HTMLInputElement).value).toBe('GPU 5');
    fireEvent.click(screen.getByLabelText('Remove GPU 4'));
    expect(screen.getAllByLabelText('Graphics card')).toHaveLength(4);
  });
  it('disables measurements for an untested GPU without modifying source values', () => {
    render(<Harness/>);
    fireEvent.change(screen.getAllByLabelText('Result status')[0], {target: {value: 'notTested'}});
    const average = screen.getAllByLabelText('Average FPS')[0] as HTMLInputElement;
    expect(average.disabled).toBe(true); expect(average.value).toBe('142.6');
  });
});
