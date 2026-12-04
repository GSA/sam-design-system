#!/usr/bin/env python3
"""Assemble a bounded Pages artifact; inspect preview storage without modifying it."""
import argparse
import json
import shutil
import subprocess
import tarfile
import tempfile
from pathlib import Path


def open_prs(path):
    records = [json.loads(line) for line in Path(path).read_text().splitlines() if line.strip()]
    for pr in records:
        if not isinstance(pr['number'], int) or pr['number'] <= 0:
            raise ValueError('Invalid PR number')
        if not isinstance(pr['created_at'], str):
            raise ValueError('Missing PR creation date')
    return sorted(records, key=lambda pr: (pr['created_at'], pr['number']))


def preview_paths(prs):
    return [f"pr-preview/pr-{pr['number']}" for pr in prs]


def tree_dirs(ref):
    result = subprocess.run(['git', 'ls-tree', '-d', '--name-only', f'{ref}:pr-preview'],
                            check=True, capture_output=True, text=True)
    return result.stdout.splitlines()


def size(path):
    """Published bytes under path; source maps are validated but not counted (assembly deletes them)."""
    total = 0
    for entry in path.rglob('*'):
        if entry.is_symlink():
            raise ValueError(f'Symlinks are not permitted in Pages artifacts: {entry}')
        if entry.is_file():
            if entry.suffix != '.map':
                total += entry.stat().st_size
        elif not entry.is_dir():
            raise ValueError(f'Unsupported file: {entry}')
    return total


def assemble(master, previews, prs, output, budget):
    if output.exists():
        raise ValueError(f'Output already exists (will not delete it): {output}')
    if not (master / 'index.html').is_file():
        raise ValueError('Master build must contain index.html')
    if (master / 'pr-preview').exists():
        raise ValueError('Master build must not already contain previews')
    master_size = size(master)
    if master_size > budget:
        raise ValueError(f'Master alone exceeds budget: {master_size} > {budget}')
    candidates = []
    for pr in prs:
        source = previews / f"pr-preview/pr-{pr['number']}"
        if not source.exists():
            print(f"Missing preview for open PR #{pr['number']}; skipping")
            continue
        if not (source / 'index.html').is_file():
            print(f"::warning::Incomplete preview #{pr['number']}; skipping")
            continue
        # One unsafe or unreadable preview must not block the public site.
        try:
            if source.is_symlink():
                raise ValueError(f'Symlink preview: {source}')
            candidates.append((pr, source, size(source)))
        except (ValueError, OSError) as error:
            print(f"::warning::Skipping preview #{pr['number']}: {error}")
    total = master_size + sum(item[2] for item in candidates)
    while total > budget:
        pr, _, count = candidates.pop(0)
        total -= count
        print(f"::warning::Omitting oldest open PR #{pr['number']} ({count} bytes) to meet Pages budget")
    shutil.copytree(master, output)
    # Source maps are unnecessary for serving the site. All callers get identical trimming.
    for entry in output.rglob('*.map'):
        entry.unlink()
    for pr, source, _ in candidates:
        destination = output / f"pr-preview/pr-{pr['number']}"
        shutil.copytree(source, destination)
        for entry in destination.rglob('*.map'):
            entry.unlink()
    (output / '.nojekyll').touch()
    measured = size(output)
    if measured > budget:
        raise ValueError(f'Final site exceeds budget: {measured} > {budget}')
    print(f'Pages site: {measured} bytes, {sum(p.is_file() for p in output.rglob("*"))} files, '
          f'{len(candidates)} previews (budget {budget} bytes)')


def archive_previews(ref, prs, destination):
    """Local dry run: read ONLY an existing ref. Never fetch, checkout or change it."""
    available = set(tree_dirs(ref))
    paths = [path for path in preview_paths(prs) if path.split('/')[-1] in available]
    if not paths:
        return
    archive = destination / 'previews.tar'
    with archive.open('wb') as stream:
        subprocess.run(['git', 'archive', ref, '--', *paths], stdout=stream, check=True)
    with tarfile.open(archive) as stream:
        for member in stream.getmembers():
            if not (member.isfile() or member.isdir()):
                raise ValueError(f'Unsupported preview archive entry: {member.name}')
            if Path(member.name).is_absolute() or '..' in Path(member.name).parts:
                raise ValueError(f'Unsafe archive entry: {member.name}')
        stream.extractall(destination, filter='data')
    archive.unlink()


def main():
    parser = argparse.ArgumentParser(description=__doc__)
    parser.add_argument('--open-prs', required=True, help='NDJSON: number and created_at per line')
    parser.add_argument('--list-paths', action='store_true', help='Sparse checkout patterns for open PRs')
    parser.add_argument('--list-stale', action='store_true', help='Dry-run only: list closed PR storage directories')
    parser.add_argument('--preview-ref', help='Existing local git ref (no fetching)')
    parser.add_argument('--preview-dir', type=Path, help='Sparse gh-pages checkout root')
    parser.add_argument('--master', type=Path)
    parser.add_argument('--output', type=Path)
    parser.add_argument('--budget-bytes', type=int, default=900_000_000)
    args = parser.parse_args()
    prs = open_prs(args.open_prs)
    if args.list_paths:
        # Anchored non-cone patterns avoid checking out root files or other previews.
        print('\n'.join('/' + path + '/' for path in preview_paths(prs)))
        return
    if args.list_stale:
        if not args.preview_ref:
            parser.error('--list-stale requires --preview-ref')
        wanted = {path.split('/')[-1] for path in preview_paths(prs)}
        for directory in tree_dirs(args.preview_ref):
            if directory.startswith('pr-') and directory[3:].isdigit() and directory not in wanted:
                print(f'Would remove pr-preview/{directory} (NOT removed)')
        return
    if not args.master or not args.output or bool(args.preview_ref) == bool(args.preview_dir):
        parser.error('Assembly requires --master, --output and exactly one of --preview-ref/--preview-dir')
    with tempfile.TemporaryDirectory(prefix='pages-previews-', dir='/tmp') as temp:
        previews = args.preview_dir
        if args.preview_ref:
            previews = Path(temp)
            archive_previews(args.preview_ref, prs, previews)
        assemble(args.master, previews, prs, args.output, args.budget_bytes)


if __name__ == '__main__':
    main()
