#!/bin/bash
# the two films "2027 in nine looks" and "nine more"
cd "$(dirname "$0")" && ./job.sh "looks/filmed.html?set=first&word=2027&old=2026" looks-first 288 18 1 864 && ./job.sh "looks/filmed.html?set=more&word=2027&old=2027" looks-more 288 18 1 864 && echo "all packed"
